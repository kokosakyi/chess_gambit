import { describe, expect, it } from 'vitest';
import { analyzeAllMoves, FastPosition, MATE_SCORE } from '../engine/fastSearch';

describe('Built-in engine', () => {
  // Reference counts from the Chess Programming Wiki perft page.
  it.each([
    ['start', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 4, 197281],
    ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['endgame', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
    ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['castling traps', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ])('generates exactly the legal moves: %s', (_name, fen, depth, expected) => {
    expect(new FastPosition(fen).perft(depth)).toBe(expected);
  });

  it('finds mate in one and scores it above everything else', () => {
    const lines = analyzeAllMoves('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', { maxDepth: 3 });
    expect(lines[0].uci).toBe('h5f7');
    expect(lines[0].score).toBeGreaterThan(MATE_SCORE - 10);
  });

  it('scores every legal move and knows that 4.Nxe5 drops a knight', () => {
    const lines = analyzeAllMoves('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', { maxDepth: 4 });
    expect(lines).toHaveLength(33);
    const nxe5 = lines.find((l) => l.uci === 'f3e5')!;
    expect(lines[0].score - nxe5.score).toBeGreaterThan(150);
    expect(nxe5.pv[0]).toBe('c6e5');
  });
});
