import React from 'react';
import type { LessonBeat } from '../types/lesson';

interface CaptionBarProps {
  currentBeat: LessonBeat;
  activeWordIndex: number;
  allBeats: LessonBeat[];
  studioAudioLoaded: boolean;
}

export const CaptionBar: React.FC<CaptionBarProps> = ({
  currentBeat,
  activeWordIndex,
  allBeats,
  studioAudioLoaded,
}) => {
  const words = currentBeat.voiceover.trim().split(/\s+/).filter(Boolean);

  return (
    <section className="caption-box" aria-label="Voiceover captions and transcript">
      <div className="stage-header-row" style={{ marginBottom: '0.45rem' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Live Voiceover · {studioAudioLoaded ? 'Studio Audio' : 'Web Speech + Sync Clock'}
        </span>
      </div>

      <p className="caption-text">
        {words.map((word, idx) => {
          const stateClass =
            idx < activeWordIndex
              ? 'spoken'
              : idx === activeWordIndex
                ? 'active'
                : 'upcoming';
          return (
            <React.Fragment key={`${currentBeat.id}-w-${idx}`}>
              <span className={`caption-word ${stateClass}`}>{word}</span>
              {idx < words.length - 1 ? ' ' : ''}
            </React.Fragment>
          );
        })}
      </p>

      <details className="transcript-details">
        <summary>View full episode transcript ({allBeats.length} beats)</summary>
        <ol className="transcript-list">
          {allBeats.map((beat) => (
            <li key={beat.id}>
              <strong>{beat.title}:</strong> {beat.voiceover}
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
};
