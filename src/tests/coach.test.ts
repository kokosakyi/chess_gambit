import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import moveReviews from '../data/generated/moveReviews.json';
import { PLAYABLE_MOVE_NOTES, WRONG_MOVE_NOTES } from '../data/moveNotes';
import {
  getAllBookPositionChecks,
  isBookPosition,
  normalizeFenKey,
} from '../data/openingSuggestions';
import { getReviewedPositions } from '../data/reviewedPositions';
import { winChance } from '../engine/boardFacts';
import { coachMove, coachPosition } from '../engine/coach';
import type { MoveLine } from '../engine/fastSearch';
import { reviewMove } from '../engine/moveReview';

const table = moveReviews as unknown as Record<string, Record<string, [number, string]>>;

function position(path: string): Chess {
  const chess = new Chess();
  for (const san of path.split(' ').filter(Boolean)) chess.move(san);
  return chess;
}

function linesFor(fen: string): MoveLine[] {
  return Object.entries(table[normalizeFenKey(fen)]).map(([uci, [score, pv]]) => ({
    uci,
    score,
    pv: pv ? pv.split(' ') : [],
  }));
}

function uciOf(chess: Chess, san: string): string {
  const move = new Chess(chess.fen()).move(san);
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

const text = (review: { sections: { text: string }[] } | null) =>
  review?.sections.map((s) => s.text).join(' ') ?? '';

describe('Precomputed verdicts', () => {
  it('cover every legal move in every book, film and sparring position', () => {
    const positions = getReviewedPositions();
    expect(positions.length).toBeGreaterThan(350);
    for (const { key, fen } of positions) {
      const legal = new Chess(fen)
        .moves({ verbose: true })
        .map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
        .sort();
      expect(Object.keys(table[key] ?? {}).sort(), `Run npm run generate:reviews: ${key}`).toEqual(legal);
    }
  });

  it('agree with what the book recommends to White', () => {
    const weak: string[] = [];
    for (const node of getAllBookPositionChecks()) {
      const chess = position(node.moves.join(' '));
      if (chess.turn() !== 'w') continue;
      const lines = linesFor(chess.fen());
      const best = Math.max(...lines.map((l) => l.score));
      node.entrySans.forEach((san, i) => {
        const score = lines.find((l) => l.uci === uciOf(chess, san))!.score;
        const drop = winChance(best) - winChance(score);
        if (drop > (i === 0 ? 0.07 : 0.1)) weak.push(`${san} (${drop.toFixed(2)}) after ${node.moves.join(' ')}`);
      });
    }
    expect(weak).toEqual([]);
  });

  it('agree with the hand-written notes', () => {
    const check = (rows: typeof WRONG_MOVE_NOTES, wrong: boolean) => {
      for (const [path, san] of rows) {
        const chess = position(path);
        const lines = linesFor(chess.fen());
        const review = reviewMove({ fen: chess.fen(), uci: uciOf(chess, san), lines, source: 'stockfish' });
        expect(review?.isWrong, `${san} after ${path}`).toBe(wrong);
      }
    };
    check(WRONG_MOVE_NOTES, true);
    check(PLAYABLE_MOVE_NOTES, false);
  });
});

describe('Move explanations', () => {
  it('names the real refutation of 4.Nxe5 in the Two Knights', async () => {
    const chess = position('e4 e5 Nf3 Nc6 Bc4 Nf6');
    const review = await coachMove(chess.fen(), 'f3e5');
    expect(review?.verdict).toBe('blunder');
    expect(review?.continuation[0]).toBe('Nxe5');
    expect(text(review)).toContain('knight for a pawn');
    expect(review?.arrows[0]).toMatchObject({ from: 'c6', to: 'e5', variant: 'threat' });
  });

  it('does not call a playable move wrong', async () => {
    const chess = position('e4 e5 Nf3 Nc6');
    for (const san of ['Bb5', 'd4', 'Nc3']) {
      expect((await coachMove(chess.fen(), uciOf(chess, san)))?.isWrong, san).toBe(false);
    }
  });

  it("turns Black's mistakes into chances for White", async () => {
    const chess = position('e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 h3 Bh5 Nxe5');
    const review = await coachMove(chess.fen(), 'h5d1');
    expect(review?.byStudent).toBe(false);
    expect(text(review)).toContain('checkmate');
    expect(review?.continuation).toEqual(['Bxf7+', 'Ke7', 'Nd5#']);
  });
});

describe('Beyond theory', () => {
  it('gives options, plans and pitfalls after the main line ends', async () => {
    const chess = position(
      'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 h3 O-O Re1 h6 Nbd2 Re8 Nf1 Be6 Bc2 Qd7'
    );
    expect(isBookPosition(chess.fen())).toBe(false);
    const guide = (await coachPosition(chess.fen()))!;
    expect(guide.options.length).toBeGreaterThan(0);
    expect(guide.plans.map((p) => p.title)).toContain('Prepare d3 to d4');
    expect(guide.avoidMoves.length).toBeGreaterThan(0);
    for (const move of guide.avoidMoves) expect(move.why.length).toBeGreaterThan(40);
  }, 15000);

  it('points out what the opponent threatens', async () => {
    const chess = position('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 h6');
    const guide = (await coachPosition(chess.fen()))!;
    expect(guide.options[0].san).toBe('Nxf7');
    expect(guide.threat?.san).toBe('hxg5');
  }, 15000);

  it('has nothing to add once the game is over', async () => {
    const mate = position('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#');
    expect(await coachPosition(mate.fen())).toBeNull();
  });
});
