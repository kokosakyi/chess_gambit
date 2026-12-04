import { describe, expect, it } from 'vitest';
import { Chess, type Square } from 'chess.js';
import { ITALIAN_GAME_LESSON } from '../data/italianGameLesson';
import {
  buildEstimatedWordTimings,
  resolveActiveBeatVisuals,
} from '../utils/cueTimeline';

describe('Italian Game Screenplay Integrity', () => {
  it('validates every beat FEN, move, checkpoint expectedUci, and curated mistakes', () => {
    for (const beat of ITALIAN_GAME_LESSON.beats) {
      // Valid FEN check
      const chess = new Chess(beat.fen);
      expect(chess.fen()).toBeTruthy();

      if (beat.checkpoint) {
        const legalMoves = chess.moves({ verbose: true });
        const legalUcis = new Set(
          legalMoves.map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
        );

        for (const expected of beat.checkpoint.expectedUci) {
          expect(legalUcis.has(expected)).toBe(true);
        }

        for (const [mistakeUci, feedback] of Object.entries(
          beat.checkpoint.commonMistakes
        )) {
          expect(legalUcis.has(mistakeUci)).toBe(true);
          expect(feedback.moveUci).toBe(mistakeUci);
          const testBoard = new Chess(beat.fen);
          const played = testBoard.move({
            from: mistakeUci.slice(0, 2) as Square,
            to: mistakeUci.slice(2, 4) as Square,
          });
          expect(played?.san).toBe(feedback.moveSan);
        }
      }
    }
  });

  it('validates all 3 guided sparring lines have 100% legal moves and replies', () => {
    expect(ITALIAN_GAME_LESSON.sparringLines.length).toBe(3);

    for (const line of ITALIAN_GAME_LESSON.sparringLines) {
      expect(line.steps.length).toBeGreaterThanOrEqual(3);
      for (const step of line.steps) {
        for (const accepted of step.acceptedMoves) {
          const chess = new Chess(step.fen);
          const playerMove = chess.move({
            from: accepted.uci.slice(0, 2) as Square,
            to: accepted.uci.slice(2, 4) as Square,
          });
          expect(playerMove).not.toBeNull();
          expect(playerMove?.san).toBe(accepted.san);

          if (accepted.opponentReplySan) {
            const replyMove = chess.move(accepted.opponentReplySan);
            expect(replyMove).not.toBeNull();
          }
        }
      }
    }
  });

  it('activates word-anchored cues at the expected progress along the beat timeline', () => {
    const firstBeat = ITALIAN_GAME_LESSON.beats[0];
    const timings = buildEstimatedWordTimings(
      firstBeat.voiceover,
      firstBeat.estimatedDurationSec
    );

    const early = resolveActiveBeatVisuals(firstBeat, 0.0, timings);
    expect(early.arrows.length).toBe(0);
    expect(early.callout).toBeNull();

    const late = resolveActiveBeatVisuals(firstBeat, 0.95, timings);
    expect(late.arrows.length).toBe(firstBeat.arrows.length);
    expect(late.highlights.length).toBe(firstBeat.highlights.length);
    expect(late.callout?.text).toBe(firstBeat.callout?.text);
  });
});
