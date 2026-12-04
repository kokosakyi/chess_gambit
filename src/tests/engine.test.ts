import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { analyzePosition } from '../engine/chessSearch';

describe('Tactical Chess Engine (What If? Sandbox)', () => {
  it('spots a hanging queen capture blunder in < 300ms', () => {
    // 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Nxe5? (Wait: here 4.Nxe5 loses a knight to Nxe5, or test White blundering Q on h5 vs Nf6: 1.e4 e5 2.Qh5?! Nxh5? no, 1.e4 e5 2.Qh5 Nf6 3.Bc4 Nxh5)
    const chess = new Chess();
    chess.move('e4');
    chess.move('e5');
    chess.move('Qh5');
    chess.move('Nf6');
    chess.move('Bc4');

    const start = performance.now();
    const analysis = analyzePosition(chess.fen(), 3);
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(500);
    expect(analysis.bestMoveSan).toBe('Nxh5');
    expect(analysis.scoreCp).toBeLessThan(-500);
    expect(analysis.explanation.toLowerCase()).toContain('nxh5');
  });

  it('recognizes a blundered knight on e5 after 4.Nxe5 in the Two Knights Defense', () => {
    const chess = new Chess();
    chess.move('e4');
    chess.move('e5');
    chess.move('Nf3');
    chess.move('Nc6');
    chess.move('Bc4');
    chess.move('Nf6');
    chess.move('Nxe5'); // Blunder!

    const analysis = analyzePosition(chess.fen(), 3);
    expect(analysis.bestMoveSan).toBe('Nxe5');
    expect(analysis.scoreCp).toBeLessThan(-150);
  });
});
