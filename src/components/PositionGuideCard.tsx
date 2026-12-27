import React from 'react';
import type { GuideMove, PositionGuide } from '../engine/positionGuide';
import { sourceNote } from './MoveReviewBody';

interface PositionGuideCardProps {
  guide: PositionGuide;
  title: string;
  lastKnownName?: string | null;
  /** Omit to show the moves as plain text instead of buttons. */
  onPlay?: (uci: string) => void;
  onHover?: (uci: string | null) => void;
}

export const PositionGuideCard: React.FC<PositionGuideCardProps> = ({
  guide,
  title,
  lastKnownName,
  onPlay,
  onHover,
}) => {
  const opponent = guide.whiteToMove ? 'Black' : 'White';
  const row = (move: GuideMove) => (
    <>
      <strong className="guide-san">{move.san}</strong>
      <span>{move.why}</span>
    </>
  );

  return (
    <section className="panel-card guide-card" aria-label="Plans after the opening">
      <span className="atlas-eco-badge">Beyond theory</span>
      <h2>{title}</h2>
      {lastKnownName && <p className="guide-muted">Last known position: {lastKnownName}</p>}
      <p>{guide.summary}</p>

      {guide.threat && (
        <p className="guide-threat">
          <strong>{opponent} threatens {guide.threat.san}.</strong> {guide.threat.why}
        </p>
      )}

      <h3>{guide.whiteToMove ? 'Your best moves' : 'What Black should play'}</h3>
      <ul className="guide-list">
        {guide.options.map((move) => (
          <li key={move.uci}>
            {onPlay ? (
              <button
                type="button"
                className="guide-move"
                onClick={() => onPlay(move.uci)}
                onMouseEnter={() => onHover?.(move.uci)}
                onMouseLeave={() => onHover?.(null)}
                onFocus={() => onHover?.(move.uci)}
                onBlur={() => onHover?.(null)}
              >
                {row(move)}
              </button>
            ) : (
              <div className="guide-move">{row(move)}</div>
            )}
          </li>
        ))}
      </ul>

      <h3>{guide.whiteToMove ? 'How to make progress' : 'Your plans from here'}</h3>
      <dl className="review-sections">
        {guide.plans.map((plan) => (
          <div key={plan.title}>
            <dt>{plan.title}</dt>
            <dd>{plan.text}</dd>
          </div>
        ))}
      </dl>

      {(guide.avoidMoves.length > 0 || guide.avoidHabits.length > 0) && (
        <>
          <h3>{guide.whiteToMove ? 'What to avoid' : 'Black mistakes you can punish'}</h3>
          <ul className="guide-list">
            {guide.avoidMoves.map((move) => (
              <li key={move.uci} className="guide-move guide-avoid">
                {row(move)}
              </li>
            ))}
          </ul>
          {!guide.whiteToMove && guide.avoidHabits.length > 0 && <h3>What to avoid yourself</h3>}
          {guide.avoidHabits.map((habit) => (
            <p key={habit} className="guide-habit">{habit}</p>
          ))}
        </>
      )}
      <p className="review-source">{sourceNote(guide.source)}</p>
    </section>
  );
};
