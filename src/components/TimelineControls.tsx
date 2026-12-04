import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface TimelineControlsProps {
  isPlaying: boolean;
  isDisabledForCheckpoint: boolean;
  currentBeatIndex: number;
  totalBeats: number;
  beatProgress: number;
  speed: number;
  voiceMuted: boolean;
  sfxMuted: boolean;
  onTogglePlay: () => void;
  onPrevBeat: () => void;
  onNextBeat: () => void;
  onRestartBeat: () => void;
  onScrubProgress: (progress: number) => void;
  onSpeedChange: (speed: number) => void;
  onToggleVoiceMute: () => void;
  onToggleSfxMute: () => void;
}

export const TimelineControls: React.FC<TimelineControlsProps> = ({
  isPlaying,
  isDisabledForCheckpoint,
  currentBeatIndex,
  totalBeats,
  beatProgress,
  speed,
  voiceMuted,
  sfxMuted,
  onTogglePlay,
  onPrevBeat,
  onNextBeat,
  onRestartBeat,
  onScrubProgress,
  onSpeedChange,
  onToggleVoiceMute,
  onToggleSfxMute,
}) => {
  const overallProgressPct =
    totalBeats > 0
      ? Math.round(((currentBeatIndex + beatProgress) / totalBeats) * 1000) / 10
      : 0;

  return (
    <div className="player-controls" aria-label="Explainer playback controls">
      <div className="scrubber-row">
        <label htmlFor="lesson-scrubber" className="visually-hidden">
          Lesson timeline scrubber
        </label>
        <input
          id="lesson-scrubber"
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={overallProgressPct}
          onChange={(e) => {
            const val = Number(e.target.value);
            (e.currentTarget as HTMLInputElement).style.setProperty('--progress', `${val}%`);
            onScrubProgress(val / 100);
          }}
          className="scrubber-range"
          style={{ '--progress': `${overallProgressPct}%` } as React.CSSProperties}
        />
        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--muted)', minWidth: '4.5rem', textAlign: 'right' }}>
          Beat {currentBeatIndex + 1}/{totalBeats}
        </span>
      </div>

      <div className="controls-row">
        <div className="controls-group">
          <button
            type="button"
            className="primary-btn"
            onClick={onTogglePlay}
            disabled={isDisabledForCheckpoint}
          >
            {isPlaying ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onPrevBeat}
            disabled={currentBeatIndex === 0}
            aria-label="Previous beat"
          >
            <SkipBack size={15} aria-hidden="true" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onRestartBeat}
            aria-label="Replay current beat"
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>Replay</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onNextBeat}
            disabled={currentBeatIndex >= totalBeats - 1}
            aria-label="Next beat"
          >
            <span>Next</span>
            <SkipForward size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="controls-group">
          <label htmlFor="speed-select" className="visually-hidden">
            Playback speed
          </label>
          <select
            id="speed-select"
            className="icon-btn"
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
          >
            <option value={0.75}>0.75x</option>
            <option value={1}>1x</option>
            <option value={1.25}>1.25x</option>
          </select>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleVoiceMute}
            aria-pressed={voiceMuted}
            aria-label={voiceMuted ? 'Unmute voiceover' : 'Mute voiceover'}
          >
            {voiceMuted ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
            <span>{voiceMuted ? 'Voice Off' : 'Voice On'}</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSfxMute}
            aria-pressed={sfxMuted}
          >
            <span>{sfxMuted ? 'SFX Off' : 'SFX On'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
