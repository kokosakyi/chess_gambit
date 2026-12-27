import React from 'react';
import { Chess } from 'chess.js';
import type { MoveReview, ReviewSource, Verdict } from '../engine/moveReview';

export const VERDICT_LABEL: Record<Verdict, string> = {
  strong: 'Good move',
  fine: 'Fine',
  slower: 'Playable',
  mistake: 'Mistake',
  blunder: 'Blunder',
};

export function sourceNote(source: ReviewSource): string {
  return source === 'stockfish'
    ? 'Checked with Stockfish.'
    : 'Outside the book: judged by the built-in engine, so treat close calls as a guide.';
}

/** Writes "4...Nxe5 5.d4 Ng6" for a line that starts after the reviewed move. */
function numberedLine(fenBefore: string, moveSan: string, sans: string[]): string {
  const chess = new Chess(fenBefore);
  chess.move(moveSan);
  return sans
    .map((san, i) => {
      const number = chess.moveNumber();
      const isWhite = chess.turn() === 'w';
      chess.move(san);
      return isWhite ? `${number}.${san}` : i === 0 ? `${number}...${san}` : san;
    })
    .join(' ');
}

interface MoveReviewBodyProps {
  review: MoveReview;
  /** Position before the reviewed move. */
  fenBefore: string;
}

export const MoveReviewBody: React.FC<MoveReviewBodyProps> = ({ review, fenBefore }) => (
  <div className="review-body">
    <dl className="review-sections">
      {review.sections.map((section) => (
        <div key={section.title}>
          <dt>{section.title}</dt>
          <dd>{section.text}</dd>
        </div>
      ))}
    </dl>
    {review.isWrong && review.continuation.length > 0 && (
      <p className="review-line">
        <span>Likely line:</span> {numberedLine(fenBefore, review.san, review.continuation)}
      </p>
    )}
    <p className="review-source">{sourceNote(review.source)}</p>
  </div>
);
