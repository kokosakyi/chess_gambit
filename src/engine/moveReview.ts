import { Chess, type Move, type Square } from 'chess.js';
import type { ArrowCue, GhostMoveCue, PieceCode } from '../types/lesson';
import type { MoveLine } from './fastSearch';
import {
  canStillCastle,
  describeMove,
  describePieces,
  hasCastled,
  isMate,
  joinList,
  mateIn,
  moveUci,
  other,
  PIECE_NAMES,
  PIECE_POINTS,
  pieces,
  playLine,
  playUci,
  realTargets,
  undeveloped,
  winChance,
} from './boardFacts';

export type Verdict = 'strong' | 'fine' | 'slower' | 'mistake' | 'blunder';
export type ReviewSource = 'stockfish' | 'builtin';

/** Hand-written teaching note for one move in one position. */
export interface MoveNote {
  headline: string;
  why: string;
}

export interface ReviewSection {
  title: string;
  text: string;
}

export interface MoveReview {
  san: string;
  uci: string;
  verdict: Verdict;
  /** True when the move should be taken back and tried again. */
  isWrong: boolean;
  /** The student plays White; Black's moves are explained as chances for White. */
  byStudent: boolean;
  headline: string;
  sections: ReviewSection[];
  /** Short version for the voice and for screen readers. */
  spoken: string;
  /** Best reply and what follows, in SAN. */
  continuation: string[];
  arrows: ArrowCue[];
  /** The reviewed move as a ghost piece, for boards that snap the real one back. */
  ghosts: GhostMoveCue[];
  better: { uci: string; san: string } | null;
  source: ReviewSource;
}

export interface ReviewInput {
  fen: string;
  uci: string;
  /** A score for every legal move in `fen`. */
  lines: MoveLine[];
  source: ReviewSource;
  /** Moves the opening book recommends here, best first. */
  book?: Array<{ uci: string; san: string; label: string; explanation: string }>;
  /** Name of the position the move leads to, if the book knows it. */
  reaches?: string | null;
  note?: MoveNote | null;
}

const DROP = { fine: 0.04, slower: 0.08, mistake: 0.17 };

export function judge(best: number, score: number): Verdict {
  const drop = winChance(best) - winChance(score);
  if (isMate(best) && best > 0 && !isMate(score)) return drop > DROP.slower ? 'mistake' : 'slower';
  if (drop < 0.012) return 'strong';
  if (drop < DROP.fine) return 'fine';
  if (drop < DROP.slower) return 'slower';
  if (drop < DROP.mistake) return 'mistake';
  return 'blunder';
}

/**
 * Verdict for one move. A borderline move that simply leaves something hanging counts
 * as a mistake even if an engine could live with it, unless the book plays it on purpose.
 */
export function verdictFor(fen: string, line: MoveLine, bestScore: number, inBook: boolean): Verdict {
  const verdict = judge(bestScore, line.score);
  if (verdict !== 'slower' || inBook) return verdict;
  const { net, settled } = playLine(fen, [line.uci, ...line.pv]);
  return net < 0 && settled.index === 1 ? 'mistake' : verdict;
}

export function isWrongVerdict(verdict: Verdict): boolean {
  return verdict === 'mistake' || verdict === 'blunder';
}

interface Voice {
  /** "You" / "Black" */
  S: string;
  s: string;
  /** "your" / "Black’s" */
  p: string;
  P: string;
  /** The other side. */
  O: string;
  op: string;
  v: (you: string, they: string) => string;
}

function voiceFor(byStudent: boolean): Voice {
  return byStudent
    ? { S: 'You', s: 'you', p: 'your', P: 'Your', O: 'Black', op: 'Black’s', v: (you) => you }
    : { S: 'Black', s: 'Black', p: 'Black’s', P: 'Black’s', O: 'White', op: 'White’s', v: (_, they) => they };
}

interface Reason {
  kind: 'mate' | 'missed-mate' | 'missed-win' | 'hung-moved' | 'hung-other' | 'fork' | 'material' | 'tempo' | 'position';
  text: string;
  lesson: string;
}

/** Explains what the best reply does to the position the move created. */
function findReason(input: ReviewInput, line: MoveLine, best: MoveLine, voice: Voice): Reason {
  const { fen, uci } = input;
  const before = new Chess(fen);
  const after = new Chess(fen);
  const move = playUci(after, uci);
  const mover = move.color;
  const foe = other(mover);
  const { S, p, O, v } = voice;
  const name = PIECE_NAMES[move.piece];

  const played = playLine(fen, [uci, ...line.pv], best.score - line.score);
  const ideal = playLine(fen, [best.uci, ...best.pv]);
  const reply = played.moves[1];

  if (isMate(line.score) && line.score < 0) {
    const n = Math.max(1, Math.floor(mateIn(line.score)));
    const sans = played.moves.slice(1).map((m) => m.san);
    const isShort = sans.length > 0 && sans[sans.length - 1].includes('#');
    return {
      kind: 'mate',
      text: `This walks into checkmate. ${reply ? `${O} plays ${reply.san}` : `${O} has a forced mate`}${
        isShort && sans.length > 1 ? `, and after ${sans.slice(1).join(', ')} the game is over.` : isShort ? ' and the game is over.' : `, with mate in ${n} by force.`
      }`,
      lesson: 'Before every move, look at each check the opponent will have.',
    };
  }
  if (isMate(best.score) && best.score > 0) {
    const sans = ideal.moves.filter((m) => m.color === mover).map((m) => m.san);
    return {
      kind: 'missed-mate',
      text: `There was a forced checkmate here, starting with ${sans[0]}. ${move.san} lets the king get away.`,
      lesson: 'When the enemy king is exposed, check every check before anything else.',
    };
  }

  // Trust the line only when the score agrees that the material is really gone.
  // Big losses score a little under their face value, so leave room in proportion.
  const agrees = -played.settled.net * 100 <= (best.score - line.score) * 1.35 + 100;
  const loses = played.net < 0 && played.net - ideal.net <= -1 && agrees;
  const lossText = () => {
    const { index, lost, won } = played.settled;
    const gave = describePieces(lost);
    const got = describePieces(won);
    if (!gave) return '';
    const when = `After ${played.moves[index].san}`;
    return got
      ? `${when}, ${voice.s} ${v('have', 'has')} given up ${gave} for ${got}.`
      : `${when}, ${voice.s} ${v('are', 'is')} down ${gave} with nothing in return.`;
  };

  if (reply?.captured) {
    const target = PIECE_NAMES[reply.captured];
    const guards = after.attackers(reply.to, mover).length;
    const attackerName = PIECE_NAMES[reply.piece];

    if (reply.to === move.to && loses) {
      const why =
        guards === 0
          ? `Nothing protects it there, so ${reply.san} simply wins it.`
          : PIECE_POINTS[reply.piece] < PIECE_POINTS[move.piece]
            ? `It is protected, but the ${attackerName} that takes it is worth less, so the trade is bad for ${v('you', 'Black')}.`
            : `It is protected, but not enough times for the number of attackers on ${move.to}.`;
      const grabbed = move.captured
        ? `It looks like a free ${PIECE_NAMES[move.captured]}, but the ${name} lands on a square ${O} controls. `
        : `The ${name} lands on a square ${O} controls. `;
      return {
        kind: 'hung-moved',
        text: `${grabbed}${why} ${lossText()}`.trim(),
        lesson: `Before moving to a square, ask: who can capture me there, and what can I take back with?`,
      };
    }

    if (reply.to !== move.to && loses) {
      const wasAttacked = before.attackers(reply.to, foe).length > 0;
      const wasGuard = before.attackers(reply.to, mover).includes(move.from);
      const stillGuards = after.attackers(reply.to, mover).includes(move.to);
      const opened = !before.attackers(reply.to, foe).includes(reply.from);
      let why: string;
      if (wasGuard && !stillGuards) {
        why = `The ${name} on ${move.from} was protecting the ${target} on ${reply.to}. Once it moves away, ${O} can play ${reply.san}.`;
      } else if (opened) {
        why = `Moving the ${name} opens a line to ${p} ${target} on ${reply.to}, and ${O} plays ${reply.san}.`;
      } else if (wasAttacked) {
        why = `${O} was already attacking ${p} ${target} on ${reply.to}, and this move does not deal with it. ${O} plays ${reply.san}.`;
      } else {
        why = `${O} can answer ${reply.san}, taking ${p} ${target} on ${reply.to}.`;
      }
      return {
        kind: 'hung-other',
        text: `${why} ${lossText()}`.trim(),
        lesson: wasAttacked
          ? 'First deal with what the opponent is threatening, then carry on with your own plan.'
          : 'Check which pieces lose a defender or get exposed when something moves.',
      };
    }
  }

  if (reply) {
    const afterReply = new Chess(after.fen());
    playUci(afterReply, moveUci(reply));
    const targets = realTargets(afterReply, reply.to);
    const names = targets.map((t) => (t.type === 'k' ? 'king' : `${PIECE_NAMES[t.type]} on ${t.square}`));

    if (targets.length >= 2 && loses) {
      return {
        kind: 'fork',
        text: `${O} answers ${reply.san}, and one ${PIECE_NAMES[reply.piece]} attacks ${p} ${joinList(names)} at the same time. It is hard to save both. ${lossText()}`.trim(),
        lesson: 'Loose pieces invite double attacks. Keep them protected or out of reach.',
      };
    }
    if (loses) {
      const path = played.moves.slice(1, played.settled.index + 1).map((m) => m.san);
      const effect = usefulEffect(after.fen(), moveUci(reply));
      return {
        kind: 'material',
        text: `Nothing falls at once, but ${O} has ${reply.san}.${effect && ` ${effect}`}${
          path.length > 1 ? ` The line runs ${path.join(', ')}.` : ''
        } ${lossText()}`.trim(),
        lesson: 'Look one move further: after the opponent’s best reply, is everything still safe?',
      };
    }
    const hitsMoved = targets.find((t) => t.square === move.to && t.type !== 'k');
    if (hitsMoved && move.piece !== 'p') {
      return {
        kind: 'tempo',
        text: `${O} answers ${reply.san}, which attacks the ${name} that just moved. It has to move again, and ${O} gains time for free.`,
        lesson: 'Do not put a piece where a cheaper piece or pawn can chase it away.',
      };
    }
    const effect = usefulEffect(after.fen(), moveUci(reply));
    const prize = ideal.moves[0];
    if (prize.captured && ideal.net >= 2 && ideal.net - played.net >= 2) {
      return {
        kind: 'missed-win',
        text: `${S} needed to play ${prize.san} first, taking the ${PIECE_NAMES[prize.captured]} on ${prize.to}. After ${move.san}, ${O} plays ${reply.san} and the chance is gone. ${effect}`.trim(),
        lesson: 'Before you make a quiet move, check whether there is something to capture.',
      };
    }
    const gain =
      ideal.net - played.net >= 1 && ideal.net > 0 && ideal.settled.won.length > 0
        ? ` ${S} also ${v('miss', 'misses')} the chance to win ${describePieces(ideal.settled.won)} with ${prize.san}.`
        : '';
    if (reply.captured) {
      const takesBack = played.moves.slice(2, 5).some((m) => m.color === mover && m.captured);
      return {
        kind: 'position',
        text: `${O} answers ${reply.san}, taking the ${PIECE_NAMES[reply.captured]} on ${reply.to}. ${
          takesBack
            ? `There is something to take back, but the trades that follow favor ${O}.`
            : `${S} ${v('have', 'has')} no good way to win it back.`
        }${gain}`,
        lesson: 'Count the whole exchange before you start it: every capture, on both sides, until it stops.',
      };
    }
    const next = played.moves.slice(2, 5).map((m) => m.san);
    return {
      kind: 'position',
      text: `No piece is lost straight away. The trouble is that ${O} gets to play ${reply.san}. ${
        effect || (next.length > 0 ? `Play might continue ${next.join(', ')}, and ${O} is on top.` : '')
      }${gain}`.trim(),
      lesson: 'In the opening, every move should fight for the center, develop a piece or make the king safer.',
    };
  }

  return {
    kind: 'position',
    text: `It lets ${O} take over the initiative.`,
    lesson: 'In the opening, every move should fight for the center, develop a piece or make the king safer.',
  };
}

/** Like describeMove, but empty when there is nothing specific to say. */
function usefulEffect(fen: string, uci: string): string {
  const effect = describeMove(fen, uci);
  return effect.startsWith('It is a quiet') ? '' : effect;
}

/** Long-term costs that are visible on the board right after the move. */
function findCosts(fen: string, uci: string, voice: Voice): string[] {
  const before = new Chess(fen);
  const after = new Chess(fen);
  const move = playUci(after, uci);
  const color = move.color;
  const { S, p, v } = voice;
  const costs: string[] = [];
  const moveNumber = before.moveNumber();
  const waiting = undeveloped(after, color);
  const homeRank = color === 'w' ? '1' : '8';
  const isCastle = move.isKingsideCastle() || move.isQueensideCastle();

  if (!isCastle && canStillCastle(before, color) && !canStillCastle(after, color)) {
    costs.push(`${S} can no longer castle, so the king has to stay in the center.`);
  } else if (move.piece === 'r' && canStillCastle(before, color) && !isCastle) {
    const rights = [before.getCastlingRights(color), after.getCastlingRights(color)];
    if (rights[0].k && !rights[1].k) costs.push(`Moving this rook gives up kingside castling.`);
    if (rights[0].q && !rights[1].q) costs.push(`Moving this rook gives up queenside castling.`);
  }
  if (move.piece === 'q' && !move.captured && moveNumber <= 8 && waiting.length >= 2) {
    costs.push(
      `The queen is out while ${waiting.length} knights and bishops are still at home. Every time she is chased, ${voice.O} develops for free.`
    );
  }
  if ((move.piece === 'n' || move.piece === 'b') && !move.captured) {
    if (move.to[1] === homeRank && move.from[1] !== homeRank) {
      costs.push(`The ${PIECE_NAMES[move.piece]} goes back to the first row, which undoes earlier development.`);
    } else if (move.from[1] !== homeRank && waiting.length >= 2 && !isThreatened(before, move.from)) {
      costs.push(`It moves the same ${PIECE_NAMES[move.piece]} again while ${waiting.length} other pieces have not moved at all.`);
    }
    if (move.piece === 'n' && (move.to[0] === 'a' || move.to[0] === 'h')) {
      costs.push(`A knight on the edge controls only ${knightReach(move.to)} squares instead of eight in the center.`);
    }
  }
  if (move.piece === 'p') {
    const file = move.from[0];
    const kingside = pieces(after, color).find((x) => x.type === 'k')!.square;
    const kingNear = ['e', 'f', 'g', 'h'].includes(kingside[0]) && kingside[1] === homeRank;
    if (file === 'f' && kingNear && !move.captured) {
      costs.push('Moving the f-pawn opens the diagonal toward the king and weakens the squares around it.');
    } else if (file === 'g' && kingNear && !move.captured) {
      const weak = color === 'w' ? 'f3 and h3' : 'f6 and h6';
      costs.push(`Pawns cannot go back, so the squares ${weak} next to the king become weak.`);
    } else if ('abgh'.includes(file) && waiting.length >= 2 && !move.captured && moveNumber <= 10) {
      costs.push(`It is a move on the wing while ${waiting.length} of ${p} pieces still wait to be developed.`);
    }
  }
  // Boxing in one's own pieces.
  const blocked: Array<[Square, Square, string]> =
    color === 'w'
      ? [['d3', 'd2', 'c1'], ['e2', 'e1', ''], ['c3', 'c2', '']]
      : [['d6', 'd7', 'c8'], ['e7', 'e8', ''], ['c6', 'c7', '']];
  if (move.to === blocked[0][0] && move.piece !== 'p') {
    const pawn = after.get(blocked[0][1]);
    const bishop = after.get(blocked[0][2] as Square);
    if (pawn?.type === 'p' && pawn.color === color && bishop?.type === 'b' && bishop.color === color) {
      costs.push(`On ${move.to} it blocks the d-pawn, and that locks in the ${blocked[0][2]} bishop.`);
    }
  }
  if (move.piece === 'n' && move.to === blocked[2][0] && after.get(blocked[2][1])?.type === 'p' && color === 'w') {
    costs.push('It stands in front of the c-pawn, so the plan of c3 and d4 is off for now.');
  }
  if (
    !isCastle && costs.length < 2 && moveNumber >= 5 && canStillCastle(after, color) &&
    !hasCastled(after, color) && before.moves().includes('O-O') && !move.captured && waiting.length <= 2
  ) {
    costs.push(`${S} could have castled, and ${v('your', 'the')} king is still in the middle.`);
  }
  return costs.slice(0, 2);
}

function knightReach(square: string): number {
  const f = square.charCodeAt(0) - 97;
  const r = Number(square[1]) - 1;
  return [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].filter(
    ([a, b]) => f + a >= 0 && f + a < 8 && r + b >= 0 && r + b < 8
  ).length;
}

function isThreatened(chess: Chess, square: Square): boolean {
  const piece = chess.get(square);
  if (!piece) return false;
  const attackers = chess.attackers(square, other(piece.color));
  if (attackers.length === 0) return false;
  return (
    chess.attackers(square, piece.color).length === 0 ||
    attackers.some((s) => PIECE_POINTS[chess.get(s)!.type] < PIECE_POINTS[piece.type])
  );
}

function arrowsFor(moves: Move[], better: { uci: string } | null): ArrowCue[] {
  const arrows: ArrowCue[] = [];
  if (moves[1]) arrows.push({ from: moves[1].from, to: moves[1].to, variant: 'threat' });
  if (better) {
    arrows.push({ from: better.uci.slice(0, 2), to: better.uci.slice(2, 4), variant: 'plan' });
  }
  return arrows;
}

export function reviewMove(input: ReviewInput): MoveReview | null {
  const { fen, uci, lines, source, book = [], reaches, note } = input;
  const line = lines.find((l) => l.uci === uci);
  if (!line || lines.length === 0) return null;
  const best = lines.reduce((a, b) => (b.score > a.score ? b : a));
  const byStudent = new Chess(fen).turn() === 'w';
  const voice = voiceFor(byStudent);
  const bookEntry = book.find((b) => b.uci === uci);
  const verdict = verdictFor(fen, line, best.score, Boolean(bookEntry));
  const isWrong = isWrongVerdict(verdict);
  const played = playLine(fen, [uci, ...line.pv], best.score - line.score);
  const move = played.moves[0];

  // Teach the book move when it is about as good as the engine's favourite.
  const bookLine = book
    .map((b) => ({ entry: b, line: lines.find((l) => l.uci === b.uci) }))
    .find((b) => b.line && b.entry.uci !== uci && winChance(best.score) - winChance(b.line.score) < DROP.fine);
  const betterUci = bookLine?.entry.uci ?? (best.uci !== uci ? best.uci : null);
  const better =
    betterUci && verdict !== 'strong'
      ? { uci: betterUci, san: playUci(new Chess(fen), betterUci).san }
      : null;
  const betterWhy = better
    ? bookLine?.entry.explanation ?? describeMove(fen, better.uci)
    : '';

  const sections: ReviewSection[] = [];
  let headline: string;
  let spoken: string;

  if (isWrong) {
    const reason = findReason(input, line, best, voice);
    // Once a whole piece is gone, smaller habits are not worth mentioning.
    const costs = played.settled.net <= -3 ? [] : findCosts(fen, uci, voice);
    const biggest = [...played.settled.lost].sort((a, b) => PIECE_POINTS[b] - PIECE_POINTS[a]);
    const lostWord = biggest[0] ? PIECE_NAMES[biggest[0]] : '';
    headline =
      note?.headline ??
      (reason.kind === 'mate'
        ? `${move.san} allows checkmate`
        : reason.kind === 'missed-mate'
          ? `${move.san} misses a checkmate`
          : reason.kind === 'missed-win'
            ? `${move.san} misses ${playUci(new Chess(fen), best.uci).san}`
          : ['hung-moved', 'hung-other', 'fork', 'material'].includes(reason.kind) && lostWord
            ? `${move.san} loses a ${lostWord}`
            : verdict === 'blunder'
              ? `${move.san} gives away too much`
              : `${move.san} hands ${voice.O} an easier game`);
    if (note) sections.push({ title: 'Why it is wrong', text: note.why });
    sections.push({ title: note ? 'What happens next' : 'Why it is wrong', text: reason.text });
    if (costs.length > 0) sections.push({ title: 'What else it costs', text: costs.join(' ') });
    if (byStudent && better) {
      sections.push({ title: `Play ${better.san} instead`, text: betterWhy });
    } else if (!byStudent && played.moves[1]) {
      sections.push({
        title: `Your chance: ${played.moves[1].san}`,
        text:
          usefulEffect(played.moves[1].before, moveUci(played.moves[1])) ||
          'It is the strongest reply in this position.',
      });
    }
    sections.push({ title: 'Remember', text: reason.lesson });
    spoken = `${headline}. ${note?.why ?? reason.text}${byStudent && better ? ` Try ${better.san} instead.` : ''}`;
  } else if (verdict === 'slower') {
    const costs = findCosts(fen, uci, voice);
    headline = note?.headline ?? `${move.san} is playable, but there is better`;
    sections.push({
      title: 'What it does',
      text: note?.why ?? bookEntry?.explanation ?? describeMove(fen, uci),
    });
    const reply = played.moves[1];
    sections.push({
      title: 'What it gives up',
      text: [
        ...costs,
        reply ? `${voice.O} is comfortable after ${reply.san}.` : '',
      ].filter(Boolean).join(' '),
    });
    if (better) sections.push({ title: `Stronger: ${better.san}`, text: betterWhy });
    spoken = `${headline}. ${sections[1].text}${better ? ` ${better.san} is stronger.` : ''}`;
  } else {
    headline =
      note?.headline ??
      (bookEntry
        ? `${move.san}: ${bookEntry.label}`
        : reaches
          ? `${move.san} is a known move`
          : verdict === 'strong'
            ? `${move.san} is a good move`
            : `${move.san} is fine`);
    sections.push({
      title: 'What it does',
      text: note?.why ?? bookEntry?.explanation ?? describeMove(fen, uci),
    });
    if (!bookEntry && better) {
      sections.push({
        title: `The usual choice is ${better.san}`,
        text: `${betterWhy} ${move.san} is not a mistake, though. The difference is small.`,
      });
    }
    spoken = `${headline}. ${sections[0].text}`;
  }

  return {
    san: move.san,
    uci,
    verdict,
    isWrong,
    byStudent,
    headline,
    sections: sections.filter((s) => s.text),
    spoken,
    continuation: played.moves.slice(1, 7).map((m) => m.san),
    ghosts: [
      {
        from: move.from,
        to: move.to,
        piece: `${move.color}${move.piece.toUpperCase()}` as PieceCode,
        label: move.san,
      },
    ],
    arrows: isWrong ? arrowsFor(played.moves, byStudent ? better : null) : [],
    better,
    source,
  };
}
