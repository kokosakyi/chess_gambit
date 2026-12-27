import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import type { MoveLine } from './fastSearch';
import {
  canStillCastle,
  describeMove,
  hasCastled,
  isMate,
  joinList,
  material,
  PIECE_NAMES,
  PIECE_POINTS,
  pieces,
  playUci,
  realTargets,
  sortLines,
  undeveloped,
  winChance,
} from './boardFacts';
import { isWrongVerdict, judge, reviewMove, type ReviewSource } from './moveReview';

export interface GuideMove {
  uci: string;
  san: string;
  why: string;
}

export interface GuideIdea {
  title: string;
  text: string;
}

/** What to do once the opening book has nothing more to say. */
export interface PositionGuide {
  whiteToMove: boolean;
  summary: string;
  threat: GuideMove | null;
  options: GuideMove[];
  plans: GuideIdea[];
  avoidMoves: GuideMove[];
  avoidHabits: string[];
  source: ReviewSource;
}

interface Board {
  chess: Chess;
  at: (square: string, piece: string) => boolean;
  /** Squares holding a given piece, e.g. find('wn'). */
  find: (piece: string) => Square[];
  pawnFiles: (color: Color) => string;
  queensOn: boolean;
}

function readBoard(fen: string): Board {
  const chess = new Chess(fen);
  const all = pieces(chess);
  const find = (piece: string) =>
    all.filter((p) => p.color === piece[0] && p.type === piece[1]).map((p) => p.square);
  return {
    chess,
    find,
    at: (square, piece) => {
      const p = chess.get(square as Square);
      return p?.color === piece[0] && p?.type === (piece[1] as PieceSymbol);
    },
    pawnFiles: (color) => find(`${color}p`).map((s) => s[0]).join(''),
    queensOn: find('wq').length > 0 && find('bq').length > 0,
  };
}

function balanceText(fen: string, scoreForWhite: number): string {
  const points = material(new Chess(fen), 'w');
  const count = `${Math.abs(points)} point${Math.abs(points) === 1 ? '' : 's'}`;
  const stuff =
    points === 0 ? 'Material is level' : points > 0 ? `You are ${count} of material ahead` : `You are ${count} of material behind`;
  if (isMate(scoreForWhite)) {
    return `${stuff}, and ${scoreForWhite > 0 ? 'you have' : 'Black has'} a forced checkmate.`;
  }
  const chance = winChance(scoreForWhite);
  const link = (points > 0 && chance < 0.45) || (points < 0 && chance > 0.55) ? 'but' : 'and';
  const feel =
    chance > 0.8 ? 'you are winning'
    : chance > 0.62 ? 'you are clearly better'
    : chance > 0.54 ? 'you are a little better'
    : chance >= 0.46 ? 'the position is about equal'
    : chance >= 0.38 ? 'Black is a little better'
    : chance >= 0.2 ? 'Black is clearly better'
    : 'Black is winning';
  return `${stuff} ${link} ${feel}.`;
}

/** Plans for White. Each one is only offered when the board really allows it. */
function plansForWhite(board: Board): GuideIdea[] {
  const { chess, at, find, queensOn } = board;
  const ideas: GuideIdea[] = [];
  const add = (when: boolean, title: string, text: string) => {
    if (when) ideas.push({ title, text });
  };
  const castled = hasCastled(chess, 'w');
  const home = undeveloped(chess, 'w');
  const white = board.pawnFiles('w');
  const black = board.pawnFiles('b');
  const points = material(chess, 'w');
  const blackKing = find('bk')[0];
  const blackKingCentral = ['d', 'e'].includes(blackKing[0]);
  const eOpen = !white.includes('e') && !black.includes('e');
  const dOpen = !white.includes('d') && !black.includes('d');
  const rooks = find('wr');
  const bigCenter = at('d4', 'wp') && at('e4', 'wp');
  const isolated =
    at('d4', 'wp') && !white.includes('c') && !white.includes('e') && !black.includes('d');

  add(!castled && canStillCastle(chess, 'w'), 'Get your king safe',
    'You have not castled yet. Do it soon, before the center opens or a check forces your king to move.');
  add(!queensOn && find('wq').length === 0 && find('bq').length === 0, 'Bring your king into the game',
    'Queens are off, so the king is no longer in much danger. Walk it toward the center, put rooks on open files and push your extra or passed pawns.');
  add(points >= 2, 'Trade pieces, not pawns',
    'You are ahead in material. Every equal trade of pieces makes your extra material count for more and leaves Black with fewer tricks.');
  add(points <= -1 && queensOn, 'Keep the pieces on and make threats',
    'You are behind in material, so avoid equal trades. Use open lines and checks to give Black problems on every move.');
  add(blackKingCentral && queensOn && (eOpen || dOpen), 'Attack the king in the center',
    `Black’s king is still in the middle and the ${dOpen && eOpen ? 'd-file and e-file are' : dOpen ? 'd-file is' : 'e-file is'} open. Bring a rook there quickly and open more lines before the king escapes.`);
  add(isolated, 'Use your isolated d4 pawn',
    'The pawn supports a knight on e5 and gives your rooks the e-file. Play actively: rook to e1, knight to e5, queen and bishop toward Black’s king. If Black loses control of d5, push the pawn.');
  add(bigCenter && !at('e5', 'bp') && !at('d5', 'bp'), 'Use your big center',
    'Your pawns on d4 and e4 take squares away from Black’s knights. Support both pawns first, then push one of them when it attacks a piece.');
  add(at('e4', 'wp') && at('d5', 'bp'), 'Decide what to do about d5',
    'The pawns on e4 and d5 attack each other. If you take, the e-file opens and Black’s e5 pawn may become a target. If you wait, keep e4 protected.');
  const ready = at('e1', 'wr') && at('h3', 'wp');
  add(at('c3', 'wp') && at('d3', 'wp') && at('e4', 'wp') && at('e5', 'bp') && !at('d5', 'bp'), 'Prepare d3 to d4',
    ready
      ? 'This is the main break in the quiet Italian, and your rook on e1 and pawn on h3 have prepared it. Check that e4 stays protected, then push d4 to open the game on your terms.'
      : 'This is the main break in the quiet Italian. First put a rook on e1 so that e4 is protected, and stop Bg4 with h3. Then push d4 to open the game on your terms.');
  add(castled && at('d3', 'wp') && at('e4', 'wp') && (at('b1', 'wn') || at('d2', 'wn')), 'Send the queenside knight to g3',
    'The classic route is d2, f1 and then g3 or e3. From there the knight looks at f5, a strong square next to Black’s king. Clear f1 first by moving the rook to e1.');
  const diagonal = find('wb').find((s) => chess.attackers('f7', 'w').includes(s));
  add(Boolean(diagonal) && at('f7', 'bp') && !at('g5', 'wn') && queensOn && chess.attackers('f7', 'b').length <= 2, 'Add a second attacker to f7',
    `Your bishop on ${diagonal} already aims at f7. It needs a partner: look for Ng5, Qb3 or Qh5, but only when the square you use is safe.`);
  add(home.length > 0, 'Finish developing',
    `Still at home: ${joinList(home.map((p) => `the ${PIECE_NAMES[p.type]} on ${p.square}`))}. Bring ${home.length === 1 ? 'it' : 'them'} out before starting an attack.`);
  add(castled && home.length === 0 && (eOpen || dOpen) && !rooks.some((r) => (eOpen && r[0] === 'e') || (dOpen && r[0] === 'd')),
    'Put a rook on the open file',
    `The ${eOpen ? 'e' : 'd'}-file has no pawns on it. The first side to place a rook there usually controls it.`);
  add((black.match(/c/g) ?? []).length > 1, 'Target the doubled c-pawns',
    'Black’s two c-pawns cannot protect each other. Aim rooks and knights at them, and try to keep them fixed in place.');
  add(ideas.length < 2, 'Improve your worst piece',
    'Find the piece that does the least and give it a better square. A rook belongs on an open file, a knight near the center, a bishop on a long diagonal.');
  add(ideas.length < 3, 'Ask what Black wants',
    'Before each move, name Black’s best idea. If it is dangerous, stop it. If it is not, carry on with your plan.');
  return ideas.slice(0, 3);
}

function habitsToAvoid(board: Board): string[] {
  const { chess, at, find, queensOn } = board;
  const habits: string[] = [];
  const king = find('wk')[0];
  const castledShort = king === 'g1' || king === 'h1';
  const bishopOnF2 = find('bb').some((s) => ['c5', 'b6', 'a7'].includes(s));
  if (castledShort && queensOn && bishopOnF2 && at('f2', 'wp')) {
    habits.push('Do not move the f-pawn while Black’s bishop looks down the diagonal at g1. It opens the way to your king.');
  }
  if (castledShort && queensOn && at('g2', 'wp') && !habits.length) {
    habits.push('Do not push the g-pawn without a concrete reason. It is the main cover for your king.');
  }
  if (!hasCastled(chess, 'w') && canStillCastle(chess, 'w')) {
    habits.push('Do not go pawn hunting with the queen while your king is still in the center.');
  }
  const white = board.pawnFiles('w');
  if (at('d4', 'wp') && !white.includes('c') && !white.includes('e')) {
    habits.push('Do not trade off all the minor pieces. With few pieces left, the lonely d4 pawn becomes a weakness.');
  }
  if (material(chess, 'w') >= 3) habits.push('Do not hurry. When you are ahead, first check what Black threatens, then win more.');
  return habits.slice(0, 2);
}

/** How likely a human is to play a move: captures, checks and active moves are tempting. */
function temptation(fen: string, uci: string): number {
  const before = new Chess(fen);
  const chess = new Chess(fen);
  const move = playUci(chess, uci);
  const homeRank = move.color === 'w' ? '1' : '8';
  let score = 0;
  if (move.captured) score += 3 + PIECE_POINTS[move.captured] / 3;
  if (chess.inCheck()) score += 3;
  if (move.isKingsideCastle() || move.isQueensideCastle()) score += 3;
  if (realTargets(chess, move.to).length > 0) score += 2;
  if ((move.piece === 'n' || move.piece === 'b') && move.from[1] === homeRank) score += 2;
  if (move.piece === 'p' && 'cdef'.includes(move.to[0])) score += 1.5;
  if (move.piece === 'k' && !move.captured) score -= 2;
  // Dropping a big piece on a square where a pawn takes it fools nobody.
  const cheapest = Math.min(
    100,
    ...chess.attackers(move.to, move.color === 'w' ? 'b' : 'w').map((s) => PIECE_POINTS[chess.get(s)!.type])
  );
  const gain = move.captured ? PIECE_POINTS[move.captured] : 0;
  if (cheapest < PIECE_POINTS[move.piece] - gain && before.get(move.from)?.type === 'q') score -= 3;
  return score;
}

function shortReason(fen: string, uci: string, lines: MoveLine[], source: ReviewSource): string {
  const review = reviewMove({ fen, uci, lines, source });
  return review?.sections.find((s) => s.title === 'Why it is wrong')?.text ?? '';
}

export function buildPositionGuide(input: {
  fen: string;
  lines: MoveLine[];
  source: ReviewSource;
  /** What the side NOT to move could do if it had another turn. */
  threatLines?: MoveLine[] | null;
  threatFen?: string | null;
}): PositionGuide | null {
  const { fen, source } = input;
  const lines = sortLines(input.lines);
  if (lines.length === 0) return null;
  const board = readBoard(fen);
  const whiteToMove = board.chess.turn() === 'w';
  const best = lines[0];

  const options = lines
    .filter((l) => winChance(best.score) - winChance(l.score) < 0.05)
    .slice(0, 3)
    .map((l) => {
      const chess = new Chess(fen);
      const san = playUci(chess, l.uci).san;
      let follow = '';
      if (l.pv[0]) {
        const reply = playUci(chess, l.pv[0]).san;
        follow = ` Expect ${reply}${l.pv[1] ? `, and then ${playUci(chess, l.pv[1]).san}` : ''}.`;
      }
      return { uci: l.uci, san, why: describeMove(fen, l.uci) + follow };
    });

  const avoidMoves = lines
    .filter((l) => isWrongVerdict(judge(best.score, l.score)))
    .map((l) => ({ uci: l.uci, appeal: temptation(fen, l.uci) }))
    .filter((l) => l.appeal >= 1.5)
    .sort((a, b) => b.appeal - a.appeal)
    .slice(0, 8)
    .map(({ uci }) => ({
      uci,
      san: playUci(new Chess(fen), uci).san,
      why: shortReason(fen, uci, lines, source),
    }))
    // Three different lessons are worth more than the same one three times.
    .filter((move, i, all) => all.findIndex((m) => m.why === move.why) === i)
    .slice(0, 3);

  let threat: GuideMove | null = null;
  const { threatLines, threatFen } = input;
  if (threatLines?.length && threatFen) {
    const top = sortLines(threatLines)[0];
    // A real threat gains clearly more than the opponent already has.
    if (winChance(top.score) - winChance(-best.score) > 0.15) {
      threat = {
        uci: top.uci,
        san: playUci(new Chess(threatFen), top.uci).san,
        why: describeMove(threatFen, top.uci),
      };
    }
  }

  return {
    whiteToMove,
    summary: balanceText(fen, whiteToMove ? best.score : -best.score),
    threat,
    options,
    plans: plansForWhite(board),
    avoidMoves,
    avoidHabits: habitsToAvoid(board),
    source,
  };
}
