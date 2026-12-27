import { Chess } from 'chess.js';
import { ITALIAN_GAME_LESSON } from './italianGameLesson';
import { getAllBookPositionChecks, normalizeFenKey } from './openingSuggestions';

/** Every position that ships with a precomputed verdict for each legal move. */
export function getReviewedPositions(): Array<{ key: string; fen: string }> {
  const fens = new Map<string, string>();
  const add = (fen: string) => {
    const key = normalizeFenKey(fen);
    if (!fens.has(key) && !new Chess(fen).isGameOver()) fens.set(key, fen);
  };

  for (const node of getAllBookPositionChecks()) {
    const chess = new Chess();
    for (const san of node.moves) chess.move(san);
    add(chess.fen());
  }
  for (const beat of ITALIAN_GAME_LESSON.beats) add(beat.fen);
  for (const line of ITALIAN_GAME_LESSON.sparringLines) {
    for (const step of line.steps) add(step.fen);
  }

  return Array.from(fens, ([key, fen]) => ({ key, fen }));
}
