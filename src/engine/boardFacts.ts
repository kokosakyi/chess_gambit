import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { MATE_SCORE, type MoveLine } from './fastSearch';

/**
 * Small, checkable facts about a position. Everything the coach says is built from
 * these, so each function must only return things that are literally true on the board.
 */
export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

export const PIECE_POINTS: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

export const isMate = (score: number) => Math.abs(score) > MATE_SCORE / 2;
export const mateIn = (score: number) => MATE_SCORE - Math.abs(score);

/** Win probability (0..1) for a centipawn score, so that errors are judged by impact. */
export function winChance(score: number): number {
  if (isMate(score)) return score > 0 ? 1 : 0;
  return 1 / (1 + Math.exp(-0.00368208 * score));
}

export function playUci(chess: Chess, uci: string): Move {
  return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? 'q' });
}

export function moveUci(move: Move): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

export function other(color: Color): Color {
  return color === 'w' ? 'b' : 'w';
}

export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function pieces(chess: Chess, color?: Color) {
  return chess
    .board()
    .flat()
    .filter((p): p is NonNullable<typeof p> => p !== null && (!color || p.color === color));
}

export function material(chess: Chess, color: Color): number {
  return pieces(chess).reduce(
    (sum, p) => (p.type === 'k' ? sum : sum + (p.color === color ? 1 : -1) * PIECE_POINTS[p.type]),
    0
  );
}

export interface PlayedLine {
  moves: Move[];
  /** Material change for the first mover at the end of the line, in pawns. */
  net: number;
  /**
   * The quiet moment that best shows what the line costs (or wins). From there on the
   * first mover stays behind (or ahead). `lost` and `won` are what has changed hands at that moment, equal trades removed.
   */
  settled: { index: number; lost: PieceSymbol[]; won: PieceSymbol[]; net: number };
}

const FULL_PV = 8;

/**
 * Plays a line out and works out what it costs, ignoring half-finished exchanges.
 * `expectedCp` is how much the engine says is at stake; it picks the moment to report.
 */
export function playLine(fen: string, ucis: string[], expectedCp = 0): PlayedLine {
  const chess = new Chess(fen);
  const mover = chess.turn();
  const moves: Move[] = [];
  for (const uci of ucis) {
    try {
      moves.push(playUci(chess, uci));
    } catch {
      break;
    }
  }
  const isCut = ucis.length > FULL_PV;
  const nets: number[] = [];
  let running = 0;
  for (const move of moves) {
    const sign = move.color === mover ? 1 : -1;
    if (move.captured) running += sign * PIECE_POINTS[move.captured];
    if (move.promotion) running += sign * (PIECE_POINTS[move.promotion] - 1);
    nets.push(running);
  }
  // Quiet moments: the next move does not capture anything.
  const quiet = moves
    .map((_, i) => i)
    .filter((i) =>
      i === moves.length - 1 ? !(isCut && moves[i].captured) || i <= 1 : !moves[i + 1].captured
    );
  const last = quiet[quiet.length - 1] ?? 0;
  const net = nets[last] ?? 0;
  let index = last;
  if (net !== 0) {
    const misfit = (i: number) => Math.abs(Math.abs(nets[i]) * 100 - expectedCp);
    const behind: number[] = [];
    for (let q = quiet.length - 1; q >= 0 && Math.sign(nets[quiet[q]]) === Math.sign(net); q--) {
      behind.unshift(quiet[q]);
    }
    // The first such moment is the easiest to follow. Take a later one only when the
    // first tells a clearly smaller story than the engine's score does.
    index = behind[0] ?? last;
    if (expectedCp) {
      for (const i of behind) if (misfit(i) + 200 <= misfit(index)) index = i;
    }
  }

  const lost: PieceSymbol[] = [];
  const won: PieceSymbol[] = [];
  for (const move of moves.slice(0, index + 1)) {
    if (move.captured) (move.color === mover ? won : lost).push(move.captured);
  }
  for (let i = won.length - 1; i >= 0; i--) {
    const same = lost.findIndex((p) => PIECE_POINTS[p] === PIECE_POINTS[won[i]]);
    if (same >= 0) {
      lost.splice(same, 1);
      won.splice(i, 1);
    }
  }
  return { moves, net, settled: { index, lost, won, net: nets[index] ?? 0 } };
}

const NUMBER_WORDS = ['no', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

export function describePieces(list: PieceSymbol[]): string {
  const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];
  return joinList(
    order
      .map((type) => ({ type, count: list.filter((p) => p === type).length }))
      .filter(({ count }) => count > 0)
      .map(({ type, count }) =>
        count === 1 ? `a ${PIECE_NAMES[type]}` : `${NUMBER_WORDS[count]} ${PIECE_NAMES[type]}s`
      )
  );
}

export interface Target {
  square: Square;
  type: PieceSymbol;
}

/** Enemy pieces that the piece on `square` attacks and that it would actually hurt to lose. */
export function realTargets(chess: Chess, square: Square): Target[] {
  const attacker = chess.get(square);
  if (!attacker) return [];
  const enemy = other(attacker.color);
  return pieces(chess, enemy)
    .filter((p) => chess.attackers(p.square, attacker.color).includes(square))
    .filter(
      (p) =>
        p.type === 'k' ||
        PIECE_POINTS[p.type] > PIECE_POINTS[attacker.type] ||
        chess.attackers(p.square, enemy).length === 0
    )
    .map((p) => ({ square: p.square, type: p.type }));
}

/** Minor pieces still on their starting squares. */
export function undeveloped(chess: Chess, color: Color): Target[] {
  const home: Array<[Square, PieceSymbol]> =
    color === 'w'
      ? [['b1', 'n'], ['c1', 'b'], ['f1', 'b'], ['g1', 'n']]
      : [['b8', 'n'], ['c8', 'b'], ['f8', 'b'], ['g8', 'n']];
  return home
    .filter(([square, type]) => {
      const piece = chess.get(square);
      return piece?.color === color && piece.type === type;
    })
    .map(([square, type]) => ({ square, type }));
}

export function hasCastled(chess: Chess, color: Color): boolean {
  const rank = color === 'w' ? '1' : '8';
  const king = pieces(chess, color).find((p) => p.type === 'k');
  return king ? ['g', 'h', 'c', 'b'].some((f) => king.square === `${f}${rank}`) : false;
}

export function canStillCastle(chess: Chess, color: Color): boolean {
  const rights = chess.getCastlingRights(color);
  return rights.k || rights.q;
}

/** Same position with the other side to move, or null when that would be illegal. */
export function passTurn(fen: string): string | null {
  const chess = new Chess(fen);
  if (chess.inCheck()) return null;
  const parts = fen.split(' ');
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  return parts.join(' ');
}

export function sortLines(lines: MoveLine[]): MoveLine[] {
  return [...lines].sort((a, b) => b.score - a.score);
}

/** What a move does, in plain words. */
export function describeMove(fen: string, uci: string): string {
  const before = new Chess(fen);
  const chess = new Chess(fen);
  const move = playUci(chess, uci);
  const name = PIECE_NAMES[move.piece];
  const theirs = move.color === 'w' ? 'Black’s' : 'White’s';

  if (chess.isCheckmate()) return 'It is checkmate.';
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    return 'It puts the king in safety and brings a rook toward the center.';
  }

  const parts: string[] = [];
  if (move.captured) {
    const guarded = before.attackers(move.to, other(move.color)).length > 0;
    const cheap = PIECE_POINTS[move.captured] >= PIECE_POINTS[move.piece];
    parts.push(
      !guarded && !move.isEnPassant()
        ? `takes an unprotected ${PIECE_NAMES[move.captured]} on ${move.to}`
        : cheap
          ? `takes the ${PIECE_NAMES[move.captured]} on ${move.to}`
          : `takes the ${PIECE_NAMES[move.captured]} on ${move.to} even though it is protected`
    );
  }
  const targets = realTargets(chess, move.to).filter((t) => t.type !== 'k');
  if (chess.inCheck()) parts.push('gives check');
  if (targets.length > 0) {
    parts.push(
      `attacks ${theirs} ${joinList(targets.slice(0, 3).map((t) => `${PIECE_NAMES[t.type]} on ${t.square}`))}`
    );
  }
  const wasAttacked =
    move.piece !== 'p' &&
    before
      .attackers(move.from, other(move.color))
      .some(
        (s) =>
          PIECE_POINTS[before.get(s)!.type] < PIECE_POINTS[move.piece] ||
          before.attackers(move.from, move.color).length === 0
      );
  if (wasAttacked && !move.captured) parts.push(`moves the ${name} out of danger`);

  if (parts.length < 2) {
    const homeRank = move.color === 'w' ? '1' : '8';
    if ((move.piece === 'n' || move.piece === 'b') && move.from[1] === homeRank && move.to[1] !== homeRank) {
      parts.push(`develops the ${name}`);
    } else if (move.piece === 'p' && ['d', 'e'].includes(move.to[0]) && '45'.includes(move.to[1])) {
      parts.push('fights for the center');
    } else if (move.piece === 'p' && ['c', 'f'].includes(move.to[0]) && !move.captured) {
      const center = (move.to[0] === 'c' ? 'd' : 'e') + (Number(move.to[1]) + (move.color === 'w' ? 1 : -1));
      parts.push(`supports the ${center} square`);
    } else if (move.piece === 'r') {
      const file = move.to[0];
      const pawns = pieces(chess).filter((p) => p.type === 'p' && p.square[0] === file);
      if (pawns.length === 0) parts.push(`puts the rook on the open ${file}-file`);
      else if (!pawns.some((p) => p.color === move.color)) parts.push(`puts the rook on the half-open ${file}-file`);
      else parts.push(`supports the ${file}-pawn from behind`);
    }
  }
  if (parts.length === 0) {
    const guarded = pieces(chess, move.color).filter(
      (p) =>
        p.type !== 'k' &&
        p.square !== move.to &&
        chess.attackers(p.square, other(move.color)).length > 0 &&
        chess.attackers(p.square, move.color).includes(move.to) &&
        !before.attackers(p.square, move.color).includes(move.from)
    );
    if (guarded.length > 0) {
      parts.push(`protects the ${PIECE_NAMES[guarded[0].type]} on ${guarded[0].square}`);
    }
  }
  if (parts.length === 0) return `It is a quiet ${name} move.`;
  return `It ${joinList(parts)}.`;
}
