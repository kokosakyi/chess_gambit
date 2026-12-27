import { expect, it } from 'vitest';
import moveReviews from '../../data/generated/moveReviews.json';
import { getSuggestedMovesForPosition, isBookPosition } from '../../data/openingSuggestions';
import { getReviewedPositions } from '../../data/reviewedPositions';
import { reviewMove } from '../../engine/moveReview';

const table = moveReviews as unknown as Record<string, Record<string, [number, string]>>;
const SHARDS = 4;

/** All ~13,600 explanations are checked; the work is split over files that run in parallel. */
export function checkShard(shard: number): void {
  it(`explains every possible move (part ${shard + 1} of ${SHARDS})`, () => {
    let wrong = 0;
    const positions = getReviewedPositions().filter((_, i) => i % SHARDS === shard);
    for (const { key, fen } of positions) {
      const lines = Object.entries(table[key]).map(([uci, [score, pv]]) => ({
        uci,
        score,
        pv: pv ? pv.split(' ') : [],
      }));
      const book = isBookPosition(fen) ? getSuggestedMovesForPosition(fen) : [];
      for (const { uci } of lines) {
        const review = reviewMove({ fen, uci, lines, source: 'stockfish', book })!;
        const where = `${uci} in ${fen}`;
        const all = [review.headline, ...review.sections.map((s) => s.text)].join(' ');
        expect(review.sections.length, where).toBeGreaterThan(0);
        expect(all, where).not.toMatch(/undefined|null|NaN| {2}/);
        if (!review.isWrong) continue;
        wrong++;
        const why = review.sections.find((s) => s.title === 'Why it is wrong');
        expect(why?.text.length, where).toBeGreaterThan(40);
        if (review.byStudent) expect(review.better, where).not.toBeNull();
      }
    }
    expect(wrong).toBeGreaterThan(1000);
  }, 60000);
}
