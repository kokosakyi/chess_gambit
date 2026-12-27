/**
 * Compact chess searcher used when a position has no precomputed Stockfish verdict.
 *
 * It scores EVERY legal move (not just the best one), because the coach has to
 * explain why a particular move is good or bad. 0x88 board, incremental material
 * and piece-square evaluation, principal-variation search with a transposition
 * table, null-move pruning, late-move reductions and capture quiescence.
 */
export interface MoveLine {
  uci: string;
  /** Centipawns from the point of view of the side making the move. */
  score: number;
  /** Expected continuation after the move, in UCI. */
  pv: string[];
}

export const MATE_SCORE = 100000;

const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const TYPE_BY_CHAR: Record<string, number> = { p: P, n: N, b: B, r: R, q: Q, k: K };
const PROMO_CHAR = ['', '', 'n', 'b', 'r', 'q', ''];
const VALUE = [0, 100, 325, 335, 500, 950, 0];

const KNIGHT_STEPS = [-33, -31, -18, -14, 14, 18, 31, 33];
const DIAGONALS = [-17, -15, 15, 17];
const STRAIGHTS = [-16, -1, 1, 16];
const ALL_DIRS = [...DIAGONALS, ...STRAIGHTS];

// Piece-square tables from White's side, rank 8 first.
const PST: number[][] = [
  [],
  [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 32, 32, 20, 10, 10,
    4, 4, 10, 28, 28, 6, 2, 2, 0, 0, 8, 26, 26, -4, -6, -4, 4, 0, 2, 4, 4, -10, -2, 2,
    4, 6, 2, -20, -20, 10, 10, 4, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  [
    -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 2, 2, 0, -20, -40,
    -30, 4, 14, 18, 18, 14, 4, -30, -26, 6, 18, 24, 24, 18, 6, -26,
    -26, 4, 16, 22, 22, 16, 4, -26, -28, 4, 14, 14, 14, 16, 4, -28,
    -40, -20, 0, 6, 6, 0, -20, -40, -50, -36, -28, -28, -28, -28, -36, -50,
  ],
  [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 2, 0, 0, 0, 0, 2, -10,
    -10, 4, 8, 10, 10, 8, 4, -10, -8, 10, 10, 14, 14, 10, 10, -8,
    -8, 6, 16, 14, 14, 16, 6, -8, -6, 10, 10, 10, 10, 10, 10, -6,
    -8, 12, 2, 6, 6, 2, 12, -8, -20, -10, -14, -10, -10, -14, -10, -20,
  ],
  [
    0, 0, 0, 0, 0, 0, 0, 0, 10, 14, 14, 14, 14, 14, 14, 10, -4, 0, 0, 0, 0, 0, 0, -4,
    -4, 0, 0, 0, 0, 0, 0, -4, -4, 0, 0, 0, 0, 0, 0, -4, -4, 0, 0, 0, 0, 0, 0, -4,
    -4, 0, 0, 0, 0, 0, 0, -4, -2, 0, 4, 10, 10, 6, 0, -2,
  ],
  [
    -20, -10, -8, -4, -4, -8, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 4, 4, 4, 4, 0, -10, -6, 0, 4, 4, 4, 4, 0, -6,
    -6, 0, 4, 4, 4, 4, 0, -6, -8, 2, 4, 2, 2, 4, 0, -8,
    -8, 0, 4, 4, 6, 0, 0, -10, -16, -8, -4, 4, -4, -8, -10, -20,
  ],
  [
    -50, -50, -50, -50, -50, -50, -50, -50, -50, -50, -50, -50, -50, -50, -50, -50,
    -50, -50, -50, -50, -50, -50, -50, -50, -50, -50, -50, -60, -60, -50, -50, -50,
    -40, -45, -50, -60, -60, -50, -45, -40, -20, -25, -30, -40, -40, -30, -25, -20,
    12, 8, -18, -26, -26, -18, 10, 14, 18, 30, 12, -8, -2, -6, 34, 22,
  ],
];
const KING_ENDGAME = [
  -50, -30, -20, -20, -20, -20, -30, -50, -30, -10, 0, 4, 4, 0, -10, -30,
  -20, 0, 14, 20, 20, 14, 0, -20, -20, 4, 20, 28, 28, 20, 4, -20,
  -20, 4, 20, 28, 28, 20, 4, -20, -20, 0, 12, 18, 18, 12, 0, -20,
  -30, -14, 0, 4, 4, 0, -14, -30, -50, -30, -24, -20, -20, -24, -30, -50,
];

// Deterministic Zobrist keys (two 32-bit halves).
let seed = 0x2f6e2b1;
function rand32(): number {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return seed | 0;
}
const Z_LO = Int32Array.from({ length: 15 * 128 }, rand32);
const Z_HI = Int32Array.from({ length: 15 * 128 }, rand32);
const Z_CASTLE = Int32Array.from({ length: 16 }, rand32);
const Z_EP = Int32Array.from({ length: 129 }, rand32);
const Z_SIDE = rand32();

const TT_BITS = 18;
const TT_SIZE = 1 << TT_BITS;
const TT_MASK = TT_SIZE - 1;
const EXACT = 1, LOWER = 2, UPPER = 3;
const MAX_PLY = 48;
const INF = 1_000_000;

// Moves are packed: from | to << 7 | promotion << 14 | flag << 17
const F_EP = 1, F_CASTLE = 2, F_DOUBLE = 3;
const pack = (from: number, to: number, promo = 0, flag = 0) =>
  from | (to << 7) | (promo << 14) | (flag << 17);

const squareName = (sq: number) => 'abcdefgh'[sq & 7] + (8 - (sq >> 4));
const moveUci = (m: number) =>
  squareName(m & 127) + squareName((m >> 7) & 127) + PROMO_CHAR[(m >> 14) & 7];

class Timeout extends Error {}

export class FastPosition {
  // Pieces: type for White, type + 8 for Black. Index 0 = a8, 0x77 = h1.
  private board = new Uint8Array(128);
  private whiteToMove = true;
  private castling = 0; // 1 K, 2 Q, 4 k, 8 q
  private ep = 128;
  private kings = [0, 0];
  private lo = 0;
  private hi = 0;
  private history: number[] = [];

  private ttHi = new Int32Array(TT_SIZE);
  private ttMove = new Int32Array(TT_SIZE);
  private ttScore = new Int32Array(TT_SIZE);
  private ttMeta = new Uint8Array(TT_SIZE); // depth << 2 | bound
  private killers = new Int32Array(MAX_PLY * 2);
  private quietHistory = new Int32Array(16 * 128);
  private pvTable: number[][] = Array.from({ length: MAX_PLY + 1 }, () => []);
  private nodes = 0;
  private deadline = Infinity;

  constructor(fen: string) {
    const [placement, side, castling, ep] = fen.trim().split(/\s+/);
    let sq = 0;
    for (const ch of placement) {
      if (ch === '/') sq = (sq & 0x70) + 16;
      else if (ch >= '1' && ch <= '8') sq += Number(ch);
      else {
        const type = TYPE_BY_CHAR[ch.toLowerCase()];
        const black = ch === ch.toLowerCase();
        this.put(sq, black ? type + 8 : type);
        if (type === K) this.kings[black ? 1 : 0] = sq;
        sq += 1;
      }
    }
    this.whiteToMove = side !== 'b';
    if (castling?.includes('K')) this.castling |= 1;
    if (castling?.includes('Q')) this.castling |= 2;
    if (castling?.includes('k')) this.castling |= 4;
    if (castling?.includes('q')) this.castling |= 8;
    if (ep && ep !== '-') this.ep = (8 - Number(ep[1])) * 16 + (ep.charCodeAt(0) - 97);
  }

  private put(sq: number, piece: number): void {
    this.board[sq] = piece;
    this.lo ^= Z_LO[piece * 128 + sq];
    this.hi ^= Z_HI[piece * 128 + sq];
  }

  private clear(sq: number): void {
    const piece = this.board[sq];
    this.board[sq] = 0;
    this.lo ^= Z_LO[piece * 128 + sq];
    this.hi ^= Z_HI[piece * 128 + sq];
  }

  private attacked(sq: number, byWhite: boolean): boolean {
    const b = this.board;
    const c = byWhite ? 0 : 8;
    // A white pawn attacks up the board (towards index 0).
    const pawnFrom = byWhite ? 16 : -16;
    for (const side of [-1, 1]) {
      const from = sq + pawnFrom + side;
      if (!(from & 0x88) && b[from] === P + c) return true;
    }
    for (const step of KNIGHT_STEPS) {
      const from = sq + step;
      if (!(from & 0x88) && b[from] === N + c) return true;
    }
    for (let d = 0; d < 8; d++) {
      const step = ALL_DIRS[d];
      const slider = d < 4 ? B : R;
      let from = sq + step;
      let first = true;
      while (!(from & 0x88)) {
        const piece = b[from];
        if (piece) {
          if (piece === slider + c || piece === Q + c || (first && piece === K + c)) return true;
          break;
        }
        from += step;
        first = false;
      }
    }
    return false;
  }

  private inCheck(): boolean {
    return this.attacked(this.kings[this.whiteToMove ? 0 : 1], !this.whiteToMove);
  }

  private generate(capturesOnly: boolean): number[] {
    const out: number[] = [];
    const b = this.board;
    const white = this.whiteToMove;
    const own = white ? 0 : 8;
    const up = white ? -16 : 16;
    const startRow = white ? 6 : 1;
    const lastRow = white ? 0 : 7;

    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) {
        sq += 7;
        continue;
      }
      const piece = b[sq];
      if (!piece || (piece & 8) !== own) continue;
      const type = piece & 7;

      if (type === P) {
        for (const side of [-1, 1]) {
          const to = sq + up + side;
          if (to & 0x88) continue;
          const target = b[to];
          if (target && (target & 8) !== own) {
            if (to >> 4 === lastRow) for (let pr = Q; pr >= N; pr--) out.push(pack(sq, to, pr));
            else out.push(pack(sq, to));
          } else if (to === this.ep) out.push(pack(sq, to, 0, F_EP));
        }
        const one = sq + up;
        if (!b[one]) {
          if (one >> 4 === lastRow) for (let pr = Q; pr >= N; pr--) out.push(pack(sq, one, pr));
          else if (!capturesOnly) {
            out.push(pack(sq, one));
            if (sq >> 4 === startRow && !b[one + up]) out.push(pack(sq, one + up, 0, F_DOUBLE));
          }
        }
        continue;
      }

      const steps =
        type === N ? KNIGHT_STEPS : type === B ? DIAGONALS : type === R ? STRAIGHTS : ALL_DIRS;
      const slides = type === B || type === R || type === Q;
      for (const step of steps) {
        let to = sq + step;
        while (!(to & 0x88)) {
          const target = b[to];
          if (target) {
            if ((target & 8) !== own) out.push(pack(sq, to));
            break;
          }
          if (!capturesOnly) out.push(pack(sq, to));
          if (!slides) break;
          to += step;
        }
      }

      if (type === K && !capturesOnly) {
        const home = white ? 0x74 : 0x04;
        const kingSide = this.castling & (white ? 1 : 4);
        const queenSide = this.castling & (white ? 2 : 8);
        if (sq === home && (kingSide || queenSide) && !this.attacked(home, !white)) {
          if (kingSide && !b[home + 1] && !b[home + 2] && !this.attacked(home + 1, !white)) {
            out.push(pack(home, home + 2, 0, F_CASTLE));
          }
          if (
            queenSide && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
            !this.attacked(home - 1, !white)
          ) {
            out.push(pack(home, home - 2, 0, F_CASTLE));
          }
        }
      }
    }
    return out;
  }

  /** Plays a pseudo-legal move. Returns false (and undoes it) if it leaves the king in check. */
  private make(m: number): boolean {
    const from = m & 127;
    const to = (m >> 7) & 127;
    const promo = (m >> 14) & 7;
    const flag = m >> 17;
    const white = this.whiteToMove;
    const piece = this.board[from];
    const capSq = flag === F_EP ? to + (white ? 16 : -16) : to;
    const captured = this.board[capSq];

    this.history.push(m, captured, this.castling, this.ep, this.lo, this.hi);
    if (captured) this.clear(capSq);
    this.clear(from);
    this.put(to, promo ? promo + (white ? 0 : 8) : piece);
    if ((piece & 7) === K) this.kings[white ? 0 : 1] = to;
    if (flag === F_CASTLE) {
      const rookFrom = to > from ? from + 3 : from - 4;
      const rookTo = to > from ? from + 1 : from - 1;
      const rook = this.board[rookFrom];
      this.clear(rookFrom);
      this.put(rookTo, rook);
    }
    if (this.castling) {
      for (const sq of [from, to]) {
        if (sq === 0x74) this.castling &= ~3;
        else if (sq === 0x77) this.castling &= ~1;
        else if (sq === 0x70) this.castling &= ~2;
        else if (sq === 0x04) this.castling &= ~12;
        else if (sq === 0x07) this.castling &= ~4;
        else if (sq === 0x00) this.castling &= ~8;
      }
    }
    this.ep = flag === F_DOUBLE ? (from + to) >> 1 : 128;
    this.whiteToMove = !white;

    if (this.attacked(this.kings[white ? 0 : 1], !white)) {
      this.unmake();
      return false;
    }
    return true;
  }

  private unmake(): void {
    const h = this.history;
    const hi = h.pop()!;
    const lo = h.pop()!;
    const ep = h.pop()!;
    const castling = h.pop()!;
    const captured = h.pop()!;
    const m = h.pop()!;
    const from = m & 127;
    const to = (m >> 7) & 127;
    const flag = m >> 17;
    this.whiteToMove = !this.whiteToMove;
    const white = this.whiteToMove;
    const piece = (m >> 14) & 7 ? P + (white ? 0 : 8) : this.board[to];
    this.board[to] = 0;
    this.board[from] = piece;
    if (captured) this.board[flag === F_EP ? to + (white ? 16 : -16) : to] = captured;
    if ((piece & 7) === K) this.kings[white ? 0 : 1] = from;
    if (flag === F_CASTLE) {
      const rookFrom = to > from ? from + 3 : from - 4;
      const rookTo = to > from ? from + 1 : from - 1;
      this.board[rookFrom] = this.board[rookTo];
      this.board[rookTo] = 0;
    }
    this.castling = castling;
    this.ep = ep;
    this.lo = lo;
    this.hi = hi;
  }

  /** Counts leaf positions. Used by the tests to prove move generation is correct. */
  public perft(depth: number): number {
    if (depth === 0) return 1;
    let total = 0;
    for (const m of this.generate(false)) {
      if (!this.make(m)) continue;
      total += this.perft(depth - 1);
      this.unmake();
    }
    return total;
  }

  /** Static evaluation for the side to move. */
  private evaluate(): number {
    const b = this.board;
    let score = 0;
    let phase = 0;
    let kingMg = 0;
    let kingEg = 0;
    const bishops = [0, 0];
    const undeveloped = [0, 0];
    const pawnFiles = [new Uint8Array(10), new Uint8Array(10)];

    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) {
        sq += 7;
        continue;
      }
      const piece = b[sq];
      if (!piece) continue;
      const side = piece >> 3;
      const type = piece & 7;
      const row = sq >> 4;
      const idx = (side ? 7 - row : row) * 8 + (sq & 7);
      const sign = side ? -1 : 1;
      if (type === K) {
        kingMg += sign * PST[K][idx];
        kingEg += sign * KING_ENDGAME[idx];
        continue;
      }
      score += sign * (VALUE[type] + PST[type][idx]);
      if (type === P) {
        pawnFiles[side][(sq & 7) + 1]++;
        continue;
      }
      phase += type === Q ? 4 : type === R ? 2 : 1;
      if (type === B) bishops[side]++;
      if ((type === N || type === B) && idx >= 56) undeveloped[side]++;
      if (type !== N) {
        // Mobility for sliders: rewards open diagonals and files.
        let squares = 0;
        const from = type === B ? 0 : type === R ? 4 : 0;
        const until = type === B ? 4 : 8;
        for (let d = from; d < until; d++) {
          let to = sq + ALL_DIRS[d];
          while (!(to & 0x88)) {
            squares++;
            if (b[to]) break;
            to += ALL_DIRS[d];
          }
        }
        score += sign * (type === B ? squares * 3 : type === R ? squares * 2 : Math.min(squares, 12));
      }
    }

    if (bishops[0] >= 2) score += 25;
    if (bishops[1] >= 2) score -= 25;
    for (let f = 1; f <= 8; f++) {
      for (let side = 0; side < 2; side++) {
        const count = pawnFiles[side][f];
        if (!count) continue;
        let penalty = (count - 1) * 12;
        if (!pawnFiles[side][f - 1] && !pawnFiles[side][f + 1]) penalty += 10;
        score += side ? penalty : -penalty;
      }
    }

    const mid = Math.min(phase, 24) / 24;
    // King shelter: missing pawns near the king matter while queens are on.
    for (let side = 0; side < 2; side++) {
      const file = (this.kings[side] & 7) + 1;
      let open = 0;
      for (let f = Math.max(1, file - 1); f <= Math.min(8, file + 1); f++) {
        if (!pawnFiles[side][f]) open++;
      }
      const penalty = open * 16 + undeveloped[side] * 10;
      kingMg += side ? penalty : -penalty;
    }
    score += Math.round(kingMg * mid + kingEg * (1 - mid));
    return (this.whiteToMove ? score : -score) + 8;
  }

  private tick(): void {
    if ((++this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new Timeout();
  }

  private order(moves: number[], ttMove: number, ply: number): number[] {
    const b = this.board;
    const scored = moves.map((m) => {
      const to = (m >> 7) & 127;
      const victim = b[to] & 7;
      const piece = b[m & 127];
      let s: number;
      if (m === ttMove) s = 1e9;
      else if (victim) s = 1e7 + VALUE[victim] * 16 - VALUE[piece & 7];
      else if ((m >> 14) & 7) s = 9e6 + ((m >> 14) & 7);
      else if (m === this.killers[ply * 2]) s = 8e6;
      else if (m === this.killers[ply * 2 + 1]) s = 7e6;
      else s = this.quietHistory[piece * 128 + to];
      return { m, s };
    });
    scored.sort((x, y) => y.s - x.s);
    return scored.map((x) => x.m);
  }

  private quiesce(alpha: number, beta: number, ply: number): number {
    this.tick();
    this.pvTable[ply] = [];
    const check = ply < MAX_PLY - 1 && this.inCheck();
    let best = -INF;
    if (!check) {
      best = this.evaluate();
      if (best >= beta || ply >= MAX_PLY - 1) return best;
      if (best > alpha) alpha = best;
    }
    let legal = 0;
    for (const m of this.order(this.generate(!check), 0, ply)) {
      const victim = this.board[(m >> 7) & 127] & 7;
      if (!check && !((m >> 14) & 7) && best + VALUE[victim || P] + 120 < alpha) continue;
      if (!this.make(m)) continue;
      legal++;
      const score = -this.quiesce(-beta, -alpha, ply + 1);
      this.unmake();
      if (score > best) {
        best = score;
        if (score > alpha) {
          alpha = score;
          this.pvTable[ply] = [m, ...this.pvTable[ply + 1]];
          if (score >= beta) break;
        }
      }
    }
    if (check && legal === 0) return -MATE_SCORE + ply;
    return best;
  }

  private search(depth: number, alpha: number, beta: number, ply: number, allowNull: boolean): number {
    const check = this.inCheck();
    if (check) depth++;
    if (depth <= 0 || ply >= MAX_PLY - 1) return this.quiesce(alpha, beta, ply);
    this.tick();
    this.pvTable[ply] = [];

    const lo = this.lo ^ Z_CASTLE[this.castling] ^ Z_EP[this.ep] ^ (this.whiteToMove ? Z_SIDE : 0);
    const slot = lo & TT_MASK;
    const verify = this.hi ^ (lo >>> TT_BITS);
    let ttMove = 0;
    if (this.ttMeta[slot] && this.ttHi[slot] === verify) {
      ttMove = this.ttMove[slot];
      const meta = this.ttMeta[slot];
      const score = this.ttScore[slot];
      // Keep the principal variation intact: only cut with bounds in zero-width windows.
      if (meta >> 2 >= depth && beta - alpha === 1 && Math.abs(score) < MATE_SCORE - 200) {
        const bound = meta & 3;
        if (
          bound === EXACT || (bound === LOWER && score >= beta) || (bound === UPPER && score <= alpha)
        ) {
          if (ttMove) this.pvTable[ply] = [ttMove];
          return score;
        }
      }
    }

    const zeroWindow = beta - alpha === 1;
    if (allowNull && zeroWindow && !check && depth >= 3 && this.hasPieces() && this.evaluate() >= beta) {
      const ep = this.ep;
      this.ep = 128;
      this.whiteToMove = !this.whiteToMove;
      const score = -this.search(depth - 3, -beta, -beta + 1, ply + 1, false);
      this.whiteToMove = !this.whiteToMove;
      this.ep = ep;
      if (score >= beta && score < MATE_SCORE - 200) return score;
    }

    let best = -INF;
    let bestMove = 0;
    let legal = 0;
    const originalAlpha = alpha;
    for (const m of this.order(this.generate(false), ttMove, ply)) {
      const quiet = !(this.board[(m >> 7) & 127] || (m >> 14) & 7);
      const piece = this.board[m & 127];
      if (!this.make(m)) continue;
      legal++;
      let score: number;
      if (legal === 1) score = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        const reduce = depth >= 3 && legal > 4 && quiet && !check ? (legal > 14 ? 2 : 1) : 0;
        score = -this.search(depth - 1 - reduce, -alpha - 1, -alpha, ply + 1, true);
        if (score > alpha && (reduce || score < beta)) {
          score = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
        }
      }
      this.unmake();
      if (score > best) {
        best = score;
        bestMove = m;
        if (score > alpha) {
          alpha = score;
          this.pvTable[ply] = [m, ...this.pvTable[ply + 1]];
          if (score >= beta) {
            if (quiet) {
              if (this.killers[ply * 2] !== m) {
                this.killers[ply * 2 + 1] = this.killers[ply * 2];
                this.killers[ply * 2] = m;
              }
              this.quietHistory[piece * 128 + ((m >> 7) & 127)] += depth * depth;
            }
            break;
          }
        }
      }
    }

    if (legal === 0) return check ? -MATE_SCORE + ply : 0;
    this.ttHi[slot] = verify;
    this.ttMove[slot] = best > originalAlpha ? bestMove : ttMove;
    this.ttScore[slot] = best;
    this.ttMeta[slot] =
      (Math.min(depth, 60) << 2) | (best >= beta ? LOWER : best > originalAlpha ? EXACT : UPPER);
    return best;
  }

  private hasPieces(): boolean {
    const own = this.whiteToMove ? 0 : 8;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) {
        sq += 7;
        continue;
      }
      const piece = this.board[sq];
      if (piece && (piece & 8) === own && (piece & 7) !== P && (piece & 7) !== K) return true;
    }
    return false;
  }

  /** A timeout can strike anywhere in the tree, so put the root position back wholesale. */
  private snapshot(): () => void {
    const board = this.board.slice();
    const kings = [...this.kings];
    const { whiteToMove, castling, ep, lo, hi } = this;
    const depth = this.history.length;
    return () => {
      this.board = board;
      this.kings = kings;
      this.whiteToMove = whiteToMove;
      this.castling = castling;
      this.ep = ep;
      this.lo = lo;
      this.hi = hi;
      this.history.length = depth;
    };
  }

  /**
   * Scores every legal move, best first. Moves more than `window` centipawns behind
   * the best one are only known to be "at least that bad", which is all a coach needs.
   */
  public analyzeAll({ maxDepth = 5, timeMs = Infinity, window = 1200 } = {}): MoveLine[] {
    let lines: Array<{ m: number; score: number; pv: number[] }> = [];
    for (const m of this.order(this.generate(false), 0, 0)) {
      if (!this.make(m)) continue;
      this.unmake();
      lines.push({ m, score: 0, pv: [] });
    }
    const start = performance.now();
    for (let depth = 1; depth <= maxDepth; depth++) {
      // Always finish depth 2 so that a slow device still gets a sane answer.
      this.deadline = depth <= 2 ? Infinity : start + timeMs;
      const restore = this.snapshot();
      const next: typeof lines = [];
      let best = -INF;
      try {
        for (const line of lines) {
          this.make(line.m);
          const floor = best === -INF ? -INF : best - window;
          const score = -this.search(depth - 1, -INF, -floor, 1, true);
          const pv = this.pvTable[1].slice(0, 8);
          this.unmake();
          next.push({ m: line.m, score, pv });
          if (score > best) best = score;
        }
      } catch (error) {
        if (!(error instanceof Timeout)) throw error;
        restore();
        break;
      }
      next.sort((x, y) => y.score - x.score);
      lines = next;
      if (performance.now() - start > timeMs / 2) break;
    }
    return lines.map(({ m, score, pv }) => ({ uci: moveUci(m), score, pv: pv.map(moveUci) }));
  }
}

export function analyzeAllMoves(
  fen: string,
  options?: { maxDepth?: number; timeMs?: number }
): MoveLine[] {
  return new FastPosition(fen).analyzeAll(options);
}
