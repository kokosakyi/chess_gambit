import { Chess, type Move } from 'chess.js';
import { PIECE_NAMES, playUci, sortLines } from './boardFacts';
import { analyzeAllMoves, MATE_SCORE, type MoveLine } from './fastSearch';

export interface CandidateMove {
  uci: string;
  san: string;
  from: string;
  to: string;
  scoreCp: number;
  label: string;
  explanation: string;
}

export interface EngineAnalysis {
  /** Centipawns from White's perspective (positive = White better). */
  scoreCp: number;
  bestMoveUci: string;
  bestMoveSan: string;
  bestFrom: string;
  bestTo: string;
  beginnerLabel: string;
  explanation: string;
  topMoves: CandidateMove[];
}

export function formatBeginnerEvalLabel(scoreCp: number): string {
  if (scoreCp >= 9000) return 'Checkmate threat for White!';
  if (scoreCp <= -9000) return 'Checkmate threat for Black!';
  if (scoreCp >= 280) return 'White is winning material';
  if (scoreCp >= 90) return 'White has a strong advantage';
  if (scoreCp >= 30) return 'White has the initiative';
  if (scoreCp <= -280) return 'Careful — Black wins material!';
  if (scoreCp <= -90) return 'Black has a big advantage';
  if (scoreCp <= -30) return 'Black takes the initiative';
  return 'Balanced position';
}

const CENTER_SQUARES = new Set(['d4', 'e4', 'd5', 'e5', 'c4', 'c5']);

function describeCandidateMove(
  move: Move,
  sideName: string,
  scoreCp: number
): { label: string; explanation: string } {
  const pieceName = PIECE_NAMES[move.piece];
  const capName = move.captured ? PIECE_NAMES[move.captured] : null;
  const isWhite = move.color === 'w';
  const sideScore = isWhite ? scoreCp : -scoreCp;

  if (move.san.includes('#')) {
    return {
      label: 'Checkmate!',
      explanation: `${sideName} finishes the game immediately with ${move.san}.`,
    };
  }
  if (move.san === 'O-O' || move.san === 'O-O-O') {
    return {
      label: 'Castle safely',
      explanation: `Tuck the king away and connect the rooks with ${move.san}.`,
    };
  }
  if (move.san.includes('+')) {
    return {
      label: 'Deliver check',
      explanation: `${sideName} puts pressure on the king with ${move.san}.`,
    };
  }
  if (capName) {
    return {
      label: sideScore >= 120 ? 'Win material' : `Capture ${capName}`,
      explanation: `${sideName} plays ${move.san}, capturing the ${capName} on ${move.to}.`,
    };
  }
  if (move.piece === 'p' && CENTER_SQUARES.has(move.to)) {
    return {
      label: 'Control center',
      explanation: `Fight for central space and open diagonals with ${move.san}.`,
    };
  }
  if (
    (move.piece === 'n' || move.piece === 'b') &&
    ((isWhite && move.from.endsWith('1')) || (!isWhite && move.from.endsWith('8')))
  ) {
    return {
      label: `Develop ${pieceName}`,
      explanation: `Bring the ${pieceName} into the fight on ${move.to} with ${move.san}.`,
    };
  }
  return {
    label: sideScore >= 50 ? 'Strong idea' : 'Solid reply',
    explanation: `${sideName} improves the ${pieceName} to ${move.to} with ${move.san}.`,
  };
}

/** Turns scored moves into the summary the board, eval bar and road markers use. */
export function analysisFromLines(fen: string, lines: MoveLine[]): EngineAnalysis {
  const chess = new Chess(fen);
  const isWhite = chess.turn() === 'w';
  const sideName = isWhite ? 'White' : 'Black';

  if (lines.length === 0) {
    const cp = chess.isCheckmate() ? (isWhite ? -MATE_SCORE : MATE_SCORE) : 0;
    return {
      scoreCp: cp,
      bestMoveUci: '',
      bestMoveSan: '',
      bestFrom: '',
      bestTo: '',
      beginnerLabel: chess.isCheckmate()
        ? `Checkmate: ${isWhite ? 'Black' : 'White'} wins`
        : 'Draw',
      explanation: chess.isCheckmate() ? 'Checkmate on the board!' : 'The game is a draw here.',
      topMoves: [],
    };
  }

  const topMoves: CandidateMove[] = sortLines(lines)
    .slice(0, 4)
    .map((line) => {
      const move = playUci(new Chess(fen), line.uci);
      const scoreCp = isWhite ? line.score : -line.score;
      return {
        uci: line.uci,
        san: move.san,
        from: move.from,
        to: move.to,
        scoreCp,
        ...describeCandidateMove(move, sideName, scoreCp),
      };
    });

  const best = topMoves[0];
  const bestMove = playUci(new Chess(fen), best.uci);
  const pieceName = PIECE_NAMES[bestMove.piece];
  let explanation = `${sideName}'s strongest reply is ${best.san} (${pieceName} to ${best.to}).`;
  if (best.san.includes('#')) {
    explanation = `Danger! ${sideName} has checkmate with ${best.san}!`;
  } else if (bestMove.captured) {
    explanation = `${sideName} can reply with ${best.san}, capturing the ${PIECE_NAMES[bestMove.captured]} on ${best.to}!`;
  } else if (best.san.includes('+')) {
    explanation = `${sideName} can deliver check with ${best.san} to disrupt the setup.`;
  }

  return {
    scoreCp: best.scoreCp,
    bestMoveUci: best.uci,
    bestMoveSan: best.san,
    bestFrom: best.from,
    bestTo: best.to,
    beginnerLabel: formatBeginnerEvalLabel(best.scoreCp),
    explanation,
    topMoves,
  };
}

/** Evaluates any position with the built-in engine. */
export function analyzePosition(fen: string, depth = 4): EngineAnalysis {
  return analysisFromLines(fen, analyzeAllMoves(fen, { maxDepth: depth, timeMs: 1000 }));
}
