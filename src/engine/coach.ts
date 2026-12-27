import { Chess } from 'chess.js';
import { getMoveNote } from '../data/moveNotes';
import {
  getOpeningPositionInfo,
  getSuggestedMovesForPosition,
  isBookPosition,
} from '../data/openingSuggestions';
import { passTurn, playUci, sortLines } from './boardFacts';
import { engineService } from './engineService';
import type { MoveLine } from './fastSearch';
import { reviewMove, verdictFor, type MoveReview, type Verdict } from './moveReview';
import { buildPositionGuide, type PositionGuide } from './positionGuide';

/** Explains one move: what it does, or why it is wrong and what to play instead. */
export async function coachMove(fen: string, uci: string): Promise<MoveReview | null> {
  const { lines, source } = await engineService.score(fen);
  const after = new Chess(fen);
  playUci(after, uci);
  return reviewMove({
    fen,
    uci,
    lines,
    source,
    book: isBookPosition(fen) ? getSuggestedMovesForPosition(fen) : [],
    reaches: getOpeningPositionInfo(after.fen())?.name ?? null,
    note: getMoveNote(fen, uci),
  });
}

/** Plans, options and pitfalls for a position the book no longer covers. */
export async function coachPosition(fen: string): Promise<PositionGuide | null> {
  if (new Chess(fen).isGameOver()) return null;
  const { lines, source } = await engineService.score(fen);
  const threatFen = passTurn(fen);
  const threatLines = threatFen ? (await engineService.score(threatFen, 300)).lines : null;
  return buildPositionGuide({ fen, lines, source, threatFen, threatLines });
}

export interface RatedMove {
  uci: string;
  san: string;
  verdict: Verdict;
}

/** Every legal move with its verdict, best first. */
export function rateAllMoves(fen: string, lines: MoveLine[]): RatedMove[] {
  const sorted = sortLines(lines);
  const book = new Set(
    isBookPosition(fen) ? getSuggestedMovesForPosition(fen).map((m) => m.uci) : []
  );
  return sorted.map((line) => ({
    uci: line.uci,
    san: playUci(new Chess(fen), line.uci).san,
    verdict: verdictFor(fen, line, sorted[0].score, book.has(line.uci)),
  }));
}
