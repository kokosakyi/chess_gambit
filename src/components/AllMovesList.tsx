import React from 'react';
import type { RatedMove } from '../engine/coach';
import type { Verdict } from '../engine/moveReview';

const GROUPS: Array<{ title: string; verdicts: Verdict[]; tone: string }> = [
  { title: 'Good', verdicts: ['strong', 'fine'], tone: 'good' },
  { title: 'Playable', verdicts: ['slower'], tone: 'ok' },
  { title: 'Mistakes', verdicts: ['mistake', 'blunder'], tone: 'bad' },
];

interface AllMovesListProps {
  moves: RatedMove[];
  onPlay: (uci: string) => void;
}

/** Every legal move, grouped by quality. Picking one plays it and explains it. */
export const AllMovesList: React.FC<AllMovesListProps> = ({ moves, onPlay }) => (
  <details className="all-moves">
    <summary>All {moves.length} possible moves, rated</summary>
    <p className="guide-muted">Pick any move to see what it does or why it is wrong.</p>
    {GROUPS.map(({ title, verdicts, tone }) => {
      const group = moves.filter((m) => verdicts.includes(m.verdict));
      if (group.length === 0) return null;
      return (
        <div key={title}>
          <h3>{title} ({group.length})</h3>
          <div className="all-moves-row">
            {group.map((m) => (
              <button
                key={m.uci}
                type="button"
                className={`move-chip ${tone}`}
                onClick={() => onPlay(m.uci)}
              >
                {m.san}
              </button>
            ))}
          </div>
        </div>
      );
    })}
  </details>
);
