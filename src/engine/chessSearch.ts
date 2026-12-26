import { Chess, type Move, type PieceSymbol } from 'chess.js';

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

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Simplified PeSTO-inspired midgame piece-square bonuses (White perspective, rank 8 -> rank 1)
const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 27, 27, 10, 5, 5,
  0, 0, 0, 24, 24, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -22, -22, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 12, 16, 16, 12, 0, -30,
  -30, 5, 16, 22, 22, 16, 5, -30,
  -30, 0, 16, 22, 22, 16, 0, -30,
  -30, 5, 12, 16, 16, 12, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 8, 12, 12, 8, 0, -10,
  -10, 6, 8, 12, 12, 8, 6, -10,
  -10, 0, 14, 12, 12, 14, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 6, 0, 0, 0, 0, 6, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const KING_PST = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 32, 10, 0, 0, 10, 32, 20,
];

function evaluateBoard(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -15000 : 15000;
  }
  if (chess.isDraw()) return 0;

  const board = chess.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      const idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
      let val = PIECE_VALUES[piece.type];

      if (piece.type === 'p') val += PAWN_PST[idx];
      else if (piece.type === 'n') val += KNIGHT_PST[idx];
      else if (piece.type === 'b') val += BISHOP_PST[idx];
      else if (piece.type === 'k') val += KING_PST[idx];

      score += piece.color === 'w' ? val : -val;
    }
  }

  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => {
    const scoreA =
      (a.captured ? PIECE_VALUES[a.captured] * 10 - PIECE_VALUES[a.piece] : 0) +
      (a.san.includes('+') ? 90 : 0) +
      (a.promotion ? 800 : 0);
    const scoreB =
      (b.captured ? PIECE_VALUES[b.captured] * 10 - PIECE_VALUES[b.piece] : 0) +
      (b.san.includes('+') ? 90 : 0) +
      (b.promotion ? 800 : 0);
    return scoreB - scoreA;
  });
}

function quiescence(chess: Chess, alpha: number, beta: number, maximizingWhite: boolean, qDepth = 2): number {
  const standPat = evaluateBoard(chess);
  if (qDepth <= 0) return standPat;

  if (maximizingWhite) {
    if (standPat >= beta) return beta;
    let a = Math.max(alpha, standPat);
    const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => m.captured || m.san.includes('+')));
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, a, beta, false, qDepth - 1);
      chess.undo();
      if (score >= beta) return beta;
      if (score > a) a = score;
    }
    return a;
  } else {
    if (standPat <= alpha) return alpha;
    let b = Math.min(beta, standPat);
    const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => m.captured || m.san.includes('+')));
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, b, true, qDepth - 1);
      chess.undo();
      if (score <= alpha) return alpha;
      if (score < b) b = score;
    }
    return b;
  }
}

function alphabeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean
): number {
  if (depth === 0 || chess.isGameOver()) {
    if (chess.isGameOver()) return evaluateBoard(chess);
    return quiescence(chess, alpha, beta, maximizingWhite, 2);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  if (maximizingWhite) {
    let best = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphabeta(chess, depth - 1, alpha, beta, false);
      chess.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphabeta(chess, depth - 1, alpha, beta, true);
      chess.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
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

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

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

/**
 * Runs a fast tactical alpha-beta + quiescence search (depth 3) to evaluate any
 * sandbox "What if?" position and return a plain-English beginner explanation
 * along with the top candidate next moves.
 */
export function analyzePosition(fen: string, depth = 3): EngineAnalysis {
  const chess = new Chess(fen);
  const moves = orderMoves(chess.moves({ verbose: true }));

  if (moves.length === 0) {
    const cp = evaluateBoard(chess);
    return {
      scoreCp: cp,
      bestMoveUci: '',
      bestMoveSan: '',
      bestFrom: '',
      bestTo: '',
      beginnerLabel: formatBeginnerEvalLabel(cp),
      explanation: chess.isCheckmate()
        ? 'Checkmate on the board!'
        : 'The game is a draw here.',
      topMoves: [],
    };
  }

  const maximizingWhite = chess.turn() === 'w';
  const sideName = maximizingWhite ? 'White' : 'Black';
  let bestMove = moves[0];
  let bestScore = maximizingWhite ? -Infinity : Infinity;
  let alpha = -Infinity;
  let beta = Infinity;

  for (const move of moves) {
    chess.move(move);
    const val = alphabeta(chess, depth - 1, alpha, beta, !maximizingWhite);
    chess.undo();

    if (maximizingWhite) {
      if (val > bestScore) {
        bestScore = val;
        bestMove = move;
      }
      alpha = Math.max(alpha, bestScore);
    } else {
      if (val < bestScore) {
        bestScore = val;
        bestMove = move;
      }
      beta = Math.min(beta, bestScore);
    }
  }

  const bestUci = `${bestMove.from}${bestMove.to}${bestMove.promotion ?? ''}`;

  // Collect fast 1-ply + quiescence scores for alternative candidate moves without
  // re-running full depth-3 searches so analysis stays snappy (< 300ms).
  const scoredAlts: { move: Move; uci: string; scoreCp: number }[] = [];
  const altQDepth = depth >= 2 ? 1 : 0;
  for (const move of moves) {
    const uci = `${move.from}${move.to}${move.promotion ?? ''}`;
    if (uci === bestUci) continue;
    chess.move(move);
    const val = chess.isGameOver()
      ? evaluateBoard(chess)
      : quiescence(chess, -Infinity, Infinity, !maximizingWhite, altQDepth);
    chess.undo();
    scoredAlts.push({ move, uci, scoreCp: val });
  }

  scoredAlts.sort((a, b) => (maximizingWhite ? b.scoreCp - a.scoreCp : a.scoreCp - b.scoreCp));

  const bestDesc = describeCandidateMove(bestMove, sideName, bestScore);
  const topMoves: CandidateMove[] = [
    {
      uci: bestUci,
      san: bestMove.san,
      from: bestMove.from,
      to: bestMove.to,
      scoreCp: bestScore,
      label: bestDesc.label,
      explanation: bestDesc.explanation,
    },
    ...scoredAlts.slice(0, 3).map(({ move, uci, scoreCp }) => {
      const desc = describeCandidateMove(move, sideName, scoreCp);
      return {
        uci,
        san: move.san,
        from: move.from,
        to: move.to,
        scoreCp,
        label: desc.label,
        explanation: desc.explanation,
      };
    }),
  ];

  const pieceName = PIECE_NAMES[bestMove.piece];
  let explanation = `${sideName}'s strongest reply is ${bestMove.san} (${pieceName} to ${bestMove.to}).`;

  if (bestMove.san.includes('#')) {
    explanation = `Danger! ${sideName} has checkmate with ${bestMove.san}!`;
  } else if (bestMove.captured) {
    const capName = PIECE_NAMES[bestMove.captured];
    explanation = `${sideName} can reply with ${bestMove.san}, capturing your ${capName} on ${bestMove.to}!`;
  } else if (bestMove.san.includes('+')) {
    explanation = `${sideName} can deliver check with ${bestMove.san} to disrupt your setup.`;
  }

  return {
    scoreCp: bestScore,
    bestMoveUci: bestUci,
    bestMoveSan: bestMove.san,
    bestFrom: bestMove.from,
    bestTo: bestMove.to,
    beginnerLabel: formatBeginnerEvalLabel(bestScore),
    explanation,
    topMoves,
  };
}
