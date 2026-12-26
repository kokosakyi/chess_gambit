import type { OpeningLesson } from '../types/lesson';

export type VoiceoverTone = 'narration' | 'praise' | 'nudge';

export interface VoiceoverClipSpec {
  id: string;
  text: string;
  tone: VoiceoverTone;
}

export function beatClipId(beatId: string): string {
  return beatId;
}

export function checkpointSuccessClipId(beatId: string): string {
  return `cp-${beatId}-success`;
}

export function checkpointMistakeClipId(beatId: string, moveUci: string): string {
  return `cp-${beatId}-mistake-${moveUci}`;
}

export function checkpointFallbackClipId(beatId: string): string {
  return `cp-${beatId}-fallback`;
}

export function sparringIntroClipId(lineId: string): string {
  return `sp-${lineId}-intro`;
}

export function sparringNudgeClipId(lineId: string, stepId: string): string {
  return `sp-${lineId}-${stepId}-nudge`;
}

export function sparringPraiseClipId(lineId: string, stepId: string, uci: string): string {
  return `sp-${lineId}-${stepId}-praise-${uci}`;
}

export function collectAllVoiceoverClips(lesson: OpeningLesson): VoiceoverClipSpec[] {
  const clips: VoiceoverClipSpec[] = [];

  // 1. Explainer Film narration beats
  for (const beat of lesson.beats) {
    clips.push({
      id: beatClipId(beat.id),
      text: beat.voiceover,
      tone: 'narration',
    });
  }

  // 2. Interactive checkpoint responses
  for (const beat of lesson.beats) {
    const cp = beat.checkpoint;
    if (!cp) continue;
    clips.push({
      id: checkpointSuccessClipId(beat.id),
      text: cp.successVoiceover,
      tone: 'praise',
    });
    for (const [uci, mistake] of Object.entries(cp.commonMistakes)) {
      clips.push({
        id: checkpointMistakeClipId(beat.id, uci),
        text: mistake.voiceover,
        tone: 'nudge',
      });
    }
    clips.push({
      id: checkpointFallbackClipId(beat.id),
      text: cp.fallbackMistakeVoiceover,
      tone: 'nudge',
    });
  }

  // 3. Guided Sparring coaching clips
  for (const line of lesson.sparringLines) {
    clips.push({
      id: sparringIntroClipId(line.id),
      text: line.opponentIntro,
      tone: 'narration',
    });
    for (const step of line.steps) {
      clips.push({
        id: sparringNudgeClipId(line.id, step.id),
        text: step.mistakeNudge,
        tone: 'nudge',
      });
      for (const accepted of step.acceptedMoves) {
        clips.push({
          id: sparringPraiseClipId(line.id, step.id, accepted.uci),
          text: accepted.coachingPraise,
          tone: 'praise',
        });
      }
    }
  }

  return clips;
}
