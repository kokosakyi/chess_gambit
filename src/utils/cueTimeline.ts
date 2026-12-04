import type {
  ArrowCue,
  GhostMoveCue,
  KineticCallout,
  LessonBeat,
  SquareHighlightCue,
  WordTiming,
} from '../types/lesson';

/**
 * Generates proportional word timing slots across a beat duration when
 * studio word-level timestamps are not present.
 */
export function buildEstimatedWordTimings(
  voiceover: string,
  durationSec: number
): WordTiming[] {
  const words = voiceover.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const weights = words.map((w) => Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length) + (/[.,!?;:—]$/.test(w) ? 3 : 0));
  const totalWeight = weights.reduce((acc, val) => acc + val, 0);

  const safeDuration = Math.max(1.5, durationSec);
  let cursor = 0;
  return words.map((word, index) => {
    const slice = (weights[index] / totalWeight) * safeDuration;
    const startSec = cursor;
    const endSec = index === words.length - 1 ? safeDuration : cursor + slice;
    cursor = endSec;
    return { word, startSec, endSec };
  });
}

function normalizeToken(token: string): string {
  return token.toLowerCase().replace(/[^a-z0-9-]/g, '');
}

/**
 * Resolves the 0..1 progress threshold at which a cue anchored by `atWord` or `atProgress`
 * should activate during a beat.
 */
export function resolveCueActivationProgress(
  cue: { atWord?: string; atProgress?: number },
  wordTimings: WordTiming[],
  totalDurationSec: number
): number {
  if (typeof cue.atProgress === 'number') {
    return Math.min(1, Math.max(0, cue.atProgress));
  }
  if (!cue.atWord || wordTimings.length === 0) {
    return 0;
  }
  const needle = normalizeToken(cue.atWord);
  if (!needle) return 0;

  const matched = wordTimings.find((wt) => {
    const clean = normalizeToken(wt.word);
    return clean === needle || clean.startsWith(needle) || clean.includes(needle);
  });

  if (!matched || totalDurationSec <= 0) {
    return 0;
  }
  return Math.min(0.95, Math.max(0, matched.startSec / totalDurationSec));
}

export interface ActiveBeatVisuals {
  arrows: ArrowCue[];
  highlights: SquareHighlightCue[];
  ghosts: GhostMoveCue[];
  callout: KineticCallout | null;
}

/**
 * Returns only the visual cues that have triggered at the current normalized beat progress (0..1).
 */
export function resolveActiveBeatVisuals(
  beat: LessonBeat,
  progress: number,
  timings: WordTiming[]
): ActiveBeatVisuals {
  const duration = beat.estimatedDurationSec || 8;
  const clamped = Math.min(1, Math.max(0, progress));

  const arrows = beat.arrows.filter(
    (cue) => clamped >= resolveCueActivationProgress(cue, timings, duration)
  );
  const highlights = beat.highlights.filter(
    (cue) => clamped >= resolveCueActivationProgress(cue, timings, duration)
  );
  const ghosts = beat.ghosts.filter(
    (cue) => clamped >= resolveCueActivationProgress(cue, timings, duration)
  );

  let callout: KineticCallout | null = null;
  if (beat.callout) {
    const threshold = resolveCueActivationProgress(beat.callout, timings, duration);
    if (clamped >= threshold) {
      callout = beat.callout;
    }
  }

  return { arrows, highlights, ghosts, callout };
}
