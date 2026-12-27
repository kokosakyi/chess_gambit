import { Chess } from 'chess.js';
import type { CandidateMove } from '../engine/chessSearch';
import type {
  OpeningPositionInfo,
  OpeningPreset,
  SuggestedMove,
} from '../types/lesson';
import { ITALIAN_REPERTOIRE } from './italianRepertoire';

interface BookEntry {
  san: string;
  label: string;
  explanation: string;
  weight: number;
}

interface BookNode {
  info: OpeningPositionInfo;
  entries: BookEntry[];
  canonicalMoves: string[];
}

const DEFAULT_WEIGHTS = [1.0, 0.78, 0.62, 0.48];

export function normalizeFenKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}

function formatMovesText(moves: string[]): string {
  if (moves.length === 0) return 'Starting position';
  const parts: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const moveNum = i / 2 + 1;
    const white = moves[i];
    const black = moves[i + 1];
    parts.push(black ? `${moveNum}. ${white} ${black}` : `${moveNum}. ${white}`);
  }
  return parts.join(' ');
}

function fenAfterSan(moves: string[]): string {
  const chess = new Chess();
  for (const san of moves) {
    chess.move(san);
  }
  return normalizeFenKey(chess.fen());
}

/**
 * Curated Opening Atlas-style Italian Game tree (plus Sicilian entry) reaching
 * moves 8–10 across all major variations, gambits, and traps. Keyed by normalized
 * FEN so transpositions merge automatically.
 */
const OPENING_BOOK = new Map<string, BookNode>();

function register(
  moves: string[],
  info: Omit<OpeningPositionInfo, 'movesText'>,
  entries: BookEntry[]
): void {
  const key = fenAfterSan(moves);
  const existing = OPENING_BOOK.get(key);
  if (existing) {
    // Merge unique continuation entries on transpositions
    const seen = new Set(existing.entries.map((e) => e.san));
    for (const entry of entries) {
      if (!seen.has(entry.san)) {
        existing.entries.push(entry);
        seen.add(entry.san);
      }
    }
    return;
  }
  OPENING_BOOK.set(key, {
    info: {
      ...info,
      movesText: formatMovesText(moves),
    },
    entries: [...entries],
    canonicalMoves: moves,
  });
}

// =============================================================================
// 1. CORE ENTRY (C50)
// =============================================================================
register(
  [],
  { eco: 'A00', name: 'Starting Position', subline: 'Choose your opening highway' },
  [
    {
      san: 'e4',
      label: "King's Pawn",
      explanation:
        'Claims the center immediately and opens diagonals for both the queen and the light-squared bishop.',
      weight: 1.0,
    },
    {
      san: 'd4',
      label: "Queen's Pawn",
      explanation: 'Builds a sturdy central pawn stake backed immediately by the queen.',
      weight: 0.88,
    },
    {
      san: 'Nf3',
      label: 'Réti Opening',
      explanation:
        'Flexible development controlling e5 and d4 without committing center pawns yet.',
      weight: 0.66,
    },
    {
      san: 'c4',
      label: 'English Opening',
      explanation:
        'Challenges the d5 square from the flank and aims for rich positional play.',
      weight: 0.56,
    },
  ]
);

register(
  ['e4'],
  { eco: 'B00', name: "King's Pawn Opening", subline: 'Open, semi-open, or asymmetrical' },
  [
    {
      san: 'e5',
      label: 'Open Game',
      explanation:
        'Meets White head-on in the center and leads straight toward the Italian Game and Ruy Lopez.',
      weight: 1.0,
    },
    {
      san: 'c5',
      label: 'Sicilian Defense',
      explanation:
        'Asymmetrical counter-attack fighting for the d4 square from the queenside.',
      weight: 0.9,
    },
    {
      san: 'e6',
      label: 'French Defense',
      explanation: 'Prepares a rock-solid d5 pawn strike challenging White’s e4 pawn.',
      weight: 0.66,
    },
    {
      san: 'c6',
      label: 'Caro-Kann Defense',
      explanation:
        'Supports d5 while keeping the light-squared bishop free to develop outside the chain.',
      weight: 0.62,
    },
  ]
);

register(
  ['e4', 'e5'],
  { eco: 'C20', name: 'Open Game', subline: 'Direct fight for the center' },
  [
    {
      san: 'Nf3',
      label: "King's Knight",
      explanation:
        'Develops with a direct threat on Black’s e5 pawn while preparing rapid kingside castling.',
      weight: 1.0,
    },
    {
      san: 'Bc4',
      label: "Bishop's Opening",
      explanation:
        'Aims straight at f7 right away before deciding how to arrange the knights.',
      weight: 0.68,
    },
    {
      san: 'Nc3',
      label: 'Vienna Game',
      explanation:
        'Overprotects e4 and prepares flexible central or kingside pawn breaks.',
      weight: 0.58,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3'],
  { eco: 'C40', name: "King's Knight Opening", subline: 'White threatens Nxe5' },
  [
    {
      san: 'Nc6',
      label: 'Classical Reply',
      explanation:
        'The most natural defense: protects e5 while developing a knight toward the center.',
      weight: 1.0,
    },
    {
      san: 'Nf6',
      label: 'Petroff Defense',
      explanation:
        'Counter-attacks White’s e4 pawn immediately instead of passively defending e5.',
      weight: 0.72,
    },
    {
      san: 'd6',
      label: 'Philidor Defense',
      explanation:
        'Solidly defends e5 with a pawn, though it can temporarily hem in the dark-squared bishop.',
      weight: 0.52,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6'],
  { eco: 'C44', name: "King's Pawn Game", subline: 'Choose your third-move weapon' },
  [
    {
      san: 'Bc4',
      label: 'Italian Game',
      explanation:
        'Points directly at the fragile f7 square and prepares fast castling and the c3–d4 center.',
      weight: 1.0,
    },
    {
      san: 'Bb5',
      label: 'Ruy Lopez',
      explanation:
        'Pressures the c6 knight defending e5, creating timeless strategic tension.',
      weight: 0.88,
    },
    {
      san: 'd4',
      label: 'Scotch Game',
      explanation:
        'Opens the center immediately for active piece play and clear attacking lanes.',
      weight: 0.7,
    },
    {
      san: 'Nc3',
      label: 'Four Knights',
      explanation:
        'Classical symmetry where both sides develop harmoniously toward the center.',
      weight: 0.54,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
  { eco: 'C50', name: 'Italian Game', subline: 'All eyes on the f7 diagonal' },
  [
    {
      san: 'Bc5',
      label: 'Giuoco Piano',
      explanation:
        'Mirrors White’s active bishop, aiming at f2 and preparing a rich central battle.',
      weight: 1.0,
    },
    {
      san: 'Nf6',
      label: 'Two Knights Defense',
      explanation:
        'Counter-attacks e4 at once—opens the door to the Fried Liver, Polerio, and Traxler!',
      weight: 0.9,
    },
    {
      san: 'Be7',
      label: 'Hungarian Defense',
      explanation:
        'A quiet, solid retreat that sidesteps immediate tactics on f7 and prepares castling.',
      weight: 0.58,
    },
    {
      san: 'd6',
      label: 'Semi-Italian',
      explanation:
        'Reinforces e5 and opens the c8 bishop, though it concedes extra space to White.',
      weight: 0.52,
    },
    {
      san: 'Nd4',
      label: 'Blackburne Trap?!',
      explanation:
        'Sneaky gambit inviting 4.Nxe5? Qg5!—White refutes it cleanly with 4.Nxd4!',
      weight: 0.36,
    },
    {
      san: 'f5',
      label: 'Rousseau Gambit?!',
      explanation:
        'Aggressive wing strike at e4 that weakens the king; meet it calmly with 4.d3 or 4.d4!',
      weight: 0.3,
    },
  ]
);

// =============================================================================
// 2. GIUOCO PIANO CLASSICAL (3...Bc5, C53–C54)
// =============================================================================
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
  { eco: 'C50', name: 'Italian Game: Giuoco Piano', subline: 'Classical symmetry on the center' },
  [
    {
      san: 'c3',
      label: 'Classical c3–d4 Plan',
      explanation:
        'Prepares to build an ideal pawn duo on d4 and e4 while hitting Black’s bishop with tempo.',
      weight: 1.0,
    },
    {
      san: 'd3',
      label: 'Giuoco Pianissimo',
      explanation:
        'Slow, ultra-solid positional maneuvering favored by top grandmasters today.',
      weight: 0.9,
    },
    {
      san: 'b4',
      label: 'Evans Gambit',
      explanation:
        'Offers a wing pawn to deflect Black’s bishop and seize a blazing lead in development.',
      weight: 0.72,
    },
    {
      san: 'O-O',
      label: 'Castle First',
      explanation:
        'Secures the king immediately before choosing between c3–d4 or a quiet d3 setup.',
      weight: 0.68,
    },
    {
      san: 'Nc3',
      label: 'Italian Four Knights',
      explanation:
        'Develops smoothly toward the center, aiming for harmonic piece coordination.',
      weight: 0.52,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3'],
  { eco: 'C53', name: 'Giuoco Piano: Classical', subline: 'Preparing the d4 center break' },
  [
    {
      san: 'Nf6',
      label: 'Greco Variation',
      explanation:
        'Most principled reply: develops a piece and attacks e4 right before White strikes with d4.',
      weight: 1.0,
    },
    {
      san: 'd6',
      label: 'Closed Italian',
      explanation:
        'Solidly bolsters e5 so Black can meet d4 without letting the center collapse.',
      weight: 0.74,
    },
    {
      san: 'Qe7',
      label: 'Flexible Guard',
      explanation:
        'Overprotects e5 and keeps the center intact while preparing to castle.',
      weight: 0.52,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6'],
  { eco: 'C53', name: 'Giuoco Piano: Main Line', subline: 'Strike immediately or play quietly?' },
  [
    {
      san: 'd4',
      label: 'Strike the Center',
      explanation:
        'The thematic Italian punch! Attacks the c5 bishop and e5 pawn simultaneously.',
      weight: 1.0,
    },
    {
      san: 'd3',
      label: 'Giuoco Pianissimo',
      explanation:
        'Avoids early central trades and plays for a slow, flexible middlegame build-up.',
      weight: 0.88,
    },
    {
      san: 'O-O',
      label: 'King Safety',
      explanation: 'Completes kingside development first before challenging the center.',
      weight: 0.62,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4'],
  { eco: 'C54', name: 'Giuoco Piano: d4 Break', subline: 'Classic tension in the heart of the board' },
  [
    {
      san: 'exd4',
      label: 'Open the Center',
      explanation:
        'Almost forced—captures the pawn so White must decide between cxd4 and e5.',
      weight: 1.0,
    },
    {
      san: 'Bb6',
      label: 'Hold the Diagonal',
      explanation:
        'Declines the trade temporarily, keeping pressure against d4 and e4.',
      weight: 0.48,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4'],
  { eco: 'C54', name: 'Giuoco Piano: Center Exchange', subline: 'Reclaim the duo or push forward' },
  [
    {
      san: 'cxd4',
      label: 'Center Takeover',
      explanation:
        'Claims both central squares with tempo against the c5 bishop—the dream Italian center!',
      weight: 1.0,
    },
    {
      san: 'e5',
      label: 'Push Forward',
      explanation:
        'Sharp alternative chasing the f6 knight before recapturing on d4.',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4'],
  { eco: 'C54', name: 'Giuoco Piano: cxd4', subline: 'Bishop attacked with tempo' },
  [
    {
      san: 'Bb4+',
      label: 'Check on b4',
      explanation:
        'The classic sharp counter-check, forcing White to block with Bd2 or sacrifice with Nc3.',
      weight: 1.0,
    },
    {
      san: 'Bb6',
      label: 'Retreat & Target',
      explanation:
        'Keeps the bishop alive on the a7–g1 diagonal and prepares to pressure d4.',
      weight: 0.62,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+'],
  { eco: 'C54', name: 'Giuoco Piano: 6...Bb4+', subline: 'Solid Bd2 vs sharp Nc3 gambit' },
  [
    {
      san: 'Bd2',
      label: 'Solid Block',
      explanation:
        'Modern safe choice trading light-squared bishops before striking in the center.',
      weight: 1.0,
    },
    {
      san: 'Nc3',
      label: 'Greco / Möller Line',
      explanation:
        'Offers the e4 pawn to launch a ferocious central and kingside attack!',
      weight: 0.88,
    },
  ]
);

// 7. Bd2 mainline
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2'],
  { eco: 'C54', name: 'Giuoco Piano: 7.Bd2', subline: 'Safe central fight' },
  [
    {
      san: 'Bxd2+',
      label: 'Trade Bishops',
      explanation: 'Relieves pressure cleanly and prepares Black’s freeing ...d5 break.',
      weight: 1.0,
    },
    {
      san: 'Nxe4',
      label: 'Grab e4 Pawn',
      explanation: 'Tactical capture leading to lively exchanges after 8.Bxb4 Nxb4.',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2', 'Bxd2+'],
  { eco: 'C54', name: 'Giuoco Piano: 7...Bxd2+', subline: 'Recapture with knight' },
  [
    {
      san: 'Nbxd2',
      label: 'Keep Queen Active',
      explanation: 'Develops the b1 knight cleanly and keeps the queen ready for b3 or c2.',
      weight: 1.0,
    },
    {
      san: 'Qxd2',
      label: 'Queen Recapture',
      explanation: 'Direct recapture targeting e5, though Black can strike with Nxe4?!',
      weight: 0.48,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2', 'Bxd2+', 'Nbxd2'],
  { eco: 'C54', name: 'Giuoco Piano: 8.Nbxd2', subline: 'Black strikes back with ...d5' },
  [
    {
      san: 'd5',
      label: 'Central Counter',
      explanation: 'Equalizes cleanly by challenging White’s d4–e4 pawn center.',
      weight: 1.0,
    },
    {
      san: 'O-O',
      label: 'Castle Safely',
      explanation: 'Delays the central break one turn to tuck the king away first.',
      weight: 0.54,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2', 'Bxd2+', 'Nbxd2', 'd5'],
  { eco: 'C54', name: 'Giuoco Piano: 8...d5', subline: 'Sharp central simplification' },
  [
    {
      san: 'exd5',
      label: 'Open the e-File',
      explanation: 'Captures with central tension—White gets quick Qb3 and O-O play.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2', 'Bxd2+', 'Nbxd2', 'd5', 'exd5', 'Nxd5'],
  { eco: 'C54', name: 'Giuoco Piano: Isolated Queen Pawn', subline: 'Classic active IQP position' },
  [
    {
      san: 'Qb3',
      label: 'Target d5 & f7',
      explanation: 'Double attack on the d5 knight and f7 pawn—very active Italian idea!',
      weight: 1.0,
    },
    {
      san: 'O-O',
      label: 'Castle & Re1',
      explanation: 'Prioritizes king safety and puts a rook straight on the open e-file.',
      weight: 0.8,
    },
  ]
);

// 7. Nc3 Greco Gambit & Möller Attack
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3'],
  { eco: 'C54', name: 'Giuoco Piano: Greco Gambit', subline: 'White offers the e4 pawn for open lines' },
  [
    {
      san: 'Nxe4',
      label: 'Accept Pawn',
      explanation: 'The principled test—now White must play 8.O-O to unleash the attack!',
      weight: 1.0,
    },
    {
      san: 'd5',
      label: 'Counter in Center',
      explanation: 'Solid alternative sidestepping the wildest tactical fireworks.',
      weight: 0.56,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3', 'Nxe4', 'O-O'],
  { eco: 'C54', name: 'Giuoco Piano: 8.O-O', subline: 'Choose between Möller Attack and Greco Gambit' },
  [
    {
      san: 'Bxc3',
      label: 'Möller Line',
      explanation: 'Trades bishop for knight so White can answer with the famous 9.d5! attack.',
      weight: 1.0,
    },
    {
      san: 'Nxc3',
      label: 'Greco Classic',
      explanation: 'Recapturing with the knight leads to the wild 9.bxc3 Bxc3 10.Qb3! assault.',
      weight: 0.78,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3', 'Nxe4', 'O-O', 'Bxc3'],
  { eco: 'C54', name: 'Möller Attack: 8...Bxc3', subline: 'The iconic 9.d5! pawn push' },
  [
    {
      san: 'd5',
      label: 'Möller Attack!',
      explanation:
        'Sacrifices a piece temporarily to trap Black’s king in the center with Re1 next!',
      weight: 1.0,
    },
    {
      san: 'bxc3',
      label: 'Classic Recapture',
      explanation: 'Steadier option preparing Ba3 to stop Black from castling.',
      weight: 0.62,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3', 'Nxe4', 'O-O', 'Bxc3', 'd5'],
  { eco: 'C54', name: 'Möller Attack: 9.d5!', subline: 'Pure romantic-era fireworks' },
  [
    {
      san: 'Bf6',
      label: 'Main Defense',
      explanation: 'Best square for the bishop, keeping control over the long diagonal.',
      weight: 1.0,
    },
    {
      san: 'Ne5',
      label: 'Counter Knight',
      explanation: 'Returns the knight centrally to challenge White’s attacking pieces.',
      weight: 0.68,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3', 'Nxe4', 'O-O', 'Bxc3', 'd5', 'Bf6'],
  { eco: 'C54', name: 'Möller Attack: 9...Bf6', subline: 'Re1 pins the e4 knight against the king' },
  [
    {
      san: 'Re1',
      label: 'Pin on e-File',
      explanation: 'Brings the rook straight into the attack, forcing Black’s knight to stay pinned.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3', 'Nxe4', 'O-O', 'Bxc3', 'd5', 'Bf6', 'Re1', 'Ne7'],
  { eco: 'C54', name: 'Möller Attack: 10...Ne7', subline: 'Win back the piece with initiative' },
  [
    {
      san: 'Rxe4',
      label: 'Take Knight',
      explanation: 'Recovers material with crushing pressure while preparing d6 or Bg5.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3', 'Nxe4', 'O-O', 'Nxc3', 'bxc3', 'Bxc3'],
  { eco: 'C54', name: 'Greco Gambit: 9...Bxc3', subline: 'Don’t touch the rook—attack f7 and e7!' },
  [
    {
      san: 'Qb3',
      label: 'Attack f7 & c3',
      explanation: 'Creates deadly double threats against f7 and the bishop on c3!',
      weight: 1.0,
    },
    {
      san: 'Ba3',
      label: 'Stop Castling',
      explanation: 'Cuts the diagonal straight across the board to trap Black’s king forever.',
      weight: 0.9,
    },
  ]
);

// 6. e5 sharp push
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'e5'],
  { eco: 'C54', name: 'Giuoco Piano: 6.e5', subline: 'Sharp tactical lunge' },
  [
    {
      san: 'd5',
      label: 'Counter-Strike',
      explanation: 'Standard strong reply attacking White’s c4 bishop at the exact same time!',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'e5', 'd5'],
  { eco: 'C54', name: 'Giuoco Piano: 6.e5 d5', subline: 'Bishop swings to b5' },
  [
    {
      san: 'Bb5',
      label: 'Pin the Knight',
      explanation: 'Side-steps the d5 pawn while pinning Nc6 against the king.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'e5', 'd5', 'Bb5', 'Ne4'],
  { eco: 'C54', name: 'Giuoco Piano: 7...Ne4', subline: 'Dynamic outpost on e4' },
  [
    {
      san: 'cxd4',
      label: 'Reclaim Pawn',
      explanation: 'Wins back the pawn and forces Black’s bishop back to b6 or b4.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'e5', 'd5', 'Bb5', 'Ne4', 'cxd4', 'Bb6'],
  { eco: 'C54', name: 'Giuoco Piano: Sharp Center', subline: 'Both knights are active' },
  [
    {
      san: 'Nc3',
      label: 'Challenge e4',
      explanation: 'Develops smoothly and pressures the centralized e4 knight immediately.',
      weight: 1.0,
    },
    {
      san: 'O-O',
      label: 'Castle Safely',
      explanation: 'Tucks the king away while keeping strong pressure on the c6 knight.',
      weight: 0.78,
    },
  ]
);

// Closed Italian 4...d6 & 4...Qe7
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'd6'],
  { eco: 'C53', name: 'Giuoco Piano: Closed', subline: 'Solid e5 stronghold' },
  [
    {
      san: 'd4',
      label: 'Open Center',
      explanation: 'Strikes immediately with tempo against the c5 bishop.',
      weight: 1.0,
    },
    {
      san: 'd3',
      label: 'Quiet Build-up',
      explanation: 'Transposes smoothly into Giuoco Pianissimo maneuvering lines.',
      weight: 0.78,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'd6', 'd4', 'exd4', 'cxd4', 'Bb6'],
  { eco: 'C53', name: 'Giuoco Piano: Closed d4', subline: 'Ideal central pawns for White' },
  [
    {
      san: 'Nc3',
      label: 'Full Development',
      explanation: 'Brings out another active piece backing up the strong d4–e4 duo.',
      weight: 1.0,
    },
    {
      san: 'h3',
      label: 'Stop ...Bg4',
      explanation: 'Prevents the annoying pin on the f3 knight before castling.',
      weight: 0.68,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Qe7'],
  { eco: 'C53', name: 'Giuoco Piano: 4...Qe7', subline: 'Overprotecting e5' },
  [
    {
      san: 'd4',
      label: 'Seize Space',
      explanation: 'Expands with tempo since Black’s queen slightly slows down kingside development.',
      weight: 1.0,
    },
    {
      san: 'O-O',
      label: 'Castle First',
      explanation: 'Calmly completes development before striking the center.',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Qe7', 'd4', 'Bb6'],
  { eco: 'C53', name: 'Giuoco Piano: 4...Qe7 5.d4', subline: 'White leads in space' },
  [
    {
      san: 'O-O',
      label: 'Castle Safely',
      explanation: 'Prepares Re1 to stare directly down the e-file at Black’s queen!',
      weight: 1.0,
    },
  ]
);

// =============================================================================
// 3. GIUOCO PIANISSIMO (4.d3 / 4.c3 Nf6 5.d3, C50/C54)
// =============================================================================
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3'],
  { eco: 'C50', name: 'Giuoco Pianissimo', subline: 'The quiet Italian favored by champions' },
  [
    {
      san: 'Nf6',
      label: 'Main Reply',
      explanation: 'Develops naturally toward the center and readies castling.',
      weight: 1.0,
    },
    {
      san: 'd6',
      label: 'Mirror Setup',
      explanation: 'Solidifies e5 and frees the light-squared bishop.',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O'],
  { eco: 'C50', name: 'Italian Game: Early Castle', subline: 'King safe before deciding the plan' },
  [
    {
      san: 'Nf6',
      label: 'Develop & Attack e4',
      explanation: 'Best developing reply, preparing to castle smoothly too.',
      weight: 1.0,
    },
    {
      san: 'd6',
      label: 'Solid Support',
      explanation: 'Bolsters e5 and keeps things harmonious.',
      weight: 0.68,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6'],
  { eco: 'C50', name: 'Giuoco Pianissimo: 4...Nf6', subline: 'Key transposition hub' },
  [
    {
      san: 'c3',
      label: 'Modern Italian',
      explanation: 'Prepares b4/d4 space and gives the c4 bishop a safe retreat on b3/c2.',
      weight: 1.0,
    },
    {
      san: 'O-O',
      label: 'Castle First',
      explanation: 'Secures the king before committing c3 or Nc3.',
      weight: 0.82,
    },
    {
      san: 'Nc3',
      label: 'Four Knights Setup',
      explanation: 'Classical piece harmony keeping maximum flexibility.',
      weight: 0.64,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3'],
  { eco: 'C54', name: 'Giuoco Pianissimo: 5.c3', subline: 'Slow strategic squeeze' },
  [
    {
      san: 'd6',
      label: 'Classic Solid',
      explanation: 'Unlocks Black’s c8 bishop and fortifies the e5 pawn.',
      weight: 1.0,
    },
    {
      san: 'a6',
      label: 'Give Bishop Air',
      explanation: 'Carves out a7 so the dark-squared bishop can never be trapped by b4–a4.',
      weight: 0.78,
    },
    {
      san: 'O-O',
      label: 'Castle Immediately',
      explanation: 'Completes kingside development right away.',
      weight: 0.7,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6'],
  { eco: 'C54', name: 'Giuoco Pianissimo: Main Structure', subline: 'Grandmaster maneuvering battle' },
  [
    {
      san: 'O-O',
      label: 'Castle Kingside',
      explanation: 'Standard move preparing Re1, Nbd2, and the classic knight trip to f1–g3.',
      weight: 1.0,
    },
    {
      san: 'Bb3',
      label: 'Pre-emptive Retreat',
      explanation: 'Steps off c4 before Black can hit it with ...Na5 or ...d5.',
      weight: 0.72,
    },
    {
      san: 'a4',
      label: 'Clamp Queenside',
      explanation: 'Discourages Black from expanding with ...b5 and gains queenside space.',
      weight: 0.6,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6', 'O-O'],
  { eco: 'C54', name: 'Giuoco Pianissimo: 6.O-O', subline: 'Prophylaxis and central flexibility' },
  [
    {
      san: 'a6',
      label: 'Prevent Traps',
      explanation: 'Gives the c5 bishop a safe home on a7 against ...Na5 or b4.',
      weight: 1.0,
    },
    {
      san: 'a5',
      label: 'Stop b4 Expansion',
      explanation: 'Directly clamps down on White’s queenside space gain.',
      weight: 0.84,
    },
    {
      san: 'O-O',
      label: 'Mirror Castle',
      explanation: 'Symmetrical king safety before launching queenside or center play.',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6', 'O-O', 'a6'],
  { eco: 'C54', name: 'Giuoco Pianissimo: 6...a6', subline: 'Preserving the bishop pair' },
  [
    {
      san: 'Bb3',
      label: 'Safe Bishop',
      explanation: 'Tucks the Italian bishop onto its prized b3–f7 diagonal away from ...Na5.',
      weight: 1.0,
    },
    {
      san: 'Re1',
      label: 'Overprotect e4',
      explanation: 'Prepares Nbd2–f1–g3 and adds pressure straight down the e-file.',
      weight: 0.8,
    },
    {
      san: 'a4',
      label: 'Freeze b5',
      explanation: 'Stops Black’s ...b5 thrust cleanly.',
      weight: 0.7,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6', 'O-O', 'a6', 'Bb3'],
  { eco: 'C54', name: 'Giuoco Pianissimo: 7.Bb3', subline: 'Textbook modern Italian' },
  [
    {
      san: 'Ba7',
      label: 'Mirror Retreat',
      explanation: 'Tucks the bishop behind the a6 pawn where it stays safe all game.',
      weight: 1.0,
    },
    {
      san: 'O-O',
      label: 'Castle Safely',
      explanation: 'Secures the king before committing the c5 bishop.',
      weight: 0.78,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6', 'O-O', 'a6', 'Bb3', 'Ba7'],
  { eco: 'C54', name: 'Giuoco Pianissimo: 7...Ba7', subline: 'Deep strategic maneuvering' },
  [
    {
      san: 'h3',
      label: 'Stop ...Bg4',
      explanation: 'Denies Black the annoying g4 pin before shifting Nbd2–f1–g3.',
      weight: 1.0,
    },
    {
      san: 'Re1',
      label: 'Rooks to Center',
      explanation: 'Frees f1 for the knight maneuver Nbd2–f1–g3.',
      weight: 0.86,
    },
    {
      san: 'Nbd2',
      label: 'Classic Route',
      explanation: 'Starts the famous Italian knight journey toward f1, g3, and f5!',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6', 'O-O', 'a6', 'Bb3', 'Ba7', 'h3', 'O-O'],
  { eco: 'C54', name: 'Giuoco Pianissimo: 8...O-O', subline: 'Middle-game plans begin' },
  [
    {
      san: 'Re1',
      label: 'Launch Plan',
      explanation: 'Sets up Nbd2–f1–g3 and prepares a future d4 or Be3 break.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'a5'],
  { eco: 'C54', name: 'Giuoco Pianissimo: 6...a5', subline: 'Clamping down on b4' },
  [
    {
      san: 'Re1',
      label: 'Central Harmony',
      explanation: 'Prepares Nbd2–f1–g3 and frees the f1 square cleanly.',
      weight: 1.0,
    },
    {
      san: 'h3',
      label: 'Prevent ...Bg4',
      explanation: 'Neutralizes Black’s most active bishop square.',
      weight: 0.76,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'a5', 'Re1', 'O-O'],
  { eco: 'C54', name: 'Giuoco Pianissimo: 7...O-O', subline: 'Quiet tension before d4' },
  [
    {
      san: 'h3',
      label: 'Prophylaxis',
      explanation: 'Stops ...Bg4 and prepares Be3 or Nbd2.',
      weight: 1.0,
    },
    {
      san: 'Nbd2',
      label: 'Knight Maneuver',
      explanation: 'Routes the knight toward f1–g3 to build kingside pressure.',
      weight: 0.82,
    },
  ]
);

// =============================================================================
// 4. EVANS GAMBIT (3...Bc5 4.b4, C51–C52)
// =============================================================================
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'],
  { eco: 'C51', name: 'Evans Gambit', subline: 'Sacrifice a pawn for ferocious speed!' },
  [
    {
      san: 'Bxb4',
      label: 'Accept Gambit',
      explanation: 'Takes the pawn bravely—White answers with 5.c3! and massive central tempo.',
      weight: 1.0,
    },
    {
      san: 'Bb6',
      label: 'Decline Gambit',
      explanation: 'Refuses the pawn to avoid giving White rapid attacking tempos.',
      weight: 0.62,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4'],
  { eco: 'C51', name: 'Evans Gambit Accepted', subline: 'Hit the bishop immediately with c3' },
  [
    {
      san: 'c3',
      label: 'Tempo & Center',
      explanation: 'Gains another tempo on the bishop and prepares an instant d4 strike!',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3'],
  { eco: 'C51', name: 'Evans Gambit: 5.c3', subline: 'Where does Black retreat?' },
  [
    {
      san: 'Ba5',
      label: 'Modern Retreat',
      explanation: 'Pins the c3 pawn and keeps the bishop active outside the center.',
      weight: 1.0,
    },
    {
      san: 'Bc5',
      label: 'Return to c5',
      explanation: 'Leads straight into the explosive 6.d4 exd4 7.O-O! assault.',
      weight: 0.72,
    },
    {
      san: 'Be7',
      label: "Lasker's Defense",
      explanation: 'Pragmatic retreat preparing to return the pawn safely for equality.',
      weight: 0.66,
    },
    {
      san: 'Bd6',
      label: 'Stone-Ware Defense',
      explanation: 'Unusual blockading square defending e5 stubbornly.',
      weight: 0.42,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5'],
  { eco: 'C52', name: 'Evans Gambit: 5...Ba5', subline: 'Blast open the center with d4' },
  [
    {
      san: 'd4',
      label: 'Break Open!',
      explanation: 'Unleashes both bishops and targets f7 with blazing development speed.',
      weight: 1.0,
    },
    {
      san: 'O-O',
      label: 'Castle First',
      explanation: 'Keeps maximum pressure while avoiding early ...dxc3 surprises.',
      weight: 0.6,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4'],
  { eco: 'C52', name: 'Evans Gambit: 6.d4', subline: 'Open lines or defend solidly?' },
  [
    {
      san: 'exd4',
      label: 'Accept Break',
      explanation: 'Opens the e-file while White prepares O-O or Qb3.',
      weight: 1.0,
    },
    {
      san: 'd6',
      label: 'Solid e5',
      explanation: 'Refuses to open the e-file against Black’s uncastled king.',
      weight: 0.68,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4'],
  { eco: 'C52', name: 'Evans Gambit: 6...exd4', subline: 'Ignore the pawn and castle!' },
  [
    {
      san: 'O-O',
      label: 'Full Initiative',
      explanation: 'Don’t worry about the c3 pawn yet—castling puts Black’s king in real danger!',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O'],
  { eco: 'C52', name: 'Evans Gambit: 7.O-O', subline: 'Compromised Defense vs Normal Position' },
  [
    {
      san: 'Nge7',
      label: 'Develop & Block',
      explanation: 'Pragmatic setup getting ready to castle quickly.',
      weight: 1.0,
    },
    {
      san: 'dxc3',
      label: 'Compromised Defense',
      explanation: 'Greedy pawn grab—White responds with the razor-sharp 8.Qb3!',
      weight: 0.85,
    },
    {
      san: 'Bb6',
      label: 'Normal Position',
      explanation: 'Steps out of trouble before White recaptures cxd4.',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O', 'dxc3'],
  { eco: 'C52', name: 'Evans Gambit: Compromised Defense', subline: 'Double attack on f7!' },
  [
    {
      san: 'Qb3',
      label: 'Attack f7 & c3',
      explanation: 'Teams up with Bc4 straight at f7 while threatening Nxc3!',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O', 'Nge7'],
  { eco: 'C52', name: 'Evans Gambit: 7...Nge7', subline: 'Reclaim the center with tempo' },
  [
    {
      san: 'cxd4',
      label: 'Reclaim Center',
      explanation: 'Builds the dream pawn duo on d4 and e4 while keeping huge activity.',
      weight: 1.0,
    },
    {
      san: 'Ng5',
      label: 'Hit f7 Immediately!',
      explanation: 'Aggressive lunge forcing Black to play ...d5 under heavy pressure.',
      weight: 0.74,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O', 'Bb6'],
  { eco: 'C52', name: 'Evans Gambit: Normal Position', subline: 'Classic textbook Italian attack' },
  [
    {
      san: 'cxd4',
      label: 'Center Duo',
      explanation: 'Restores the classic d4–e4 powerhouse while preparing Ba3 or d5.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Bc5', 'd4', 'exd4', 'O-O', 'd6', 'cxd4', 'Bb6'],
  { eco: 'C52', name: 'Evans Gambit: 5...Bc5 Normal', subline: 'Open diagonals everywhere' },
  [
    {
      san: 'Nc3',
      label: 'Develop Rapidly',
      explanation: 'Brings every piece toward the attack while keeping d5 in reserve.',
      weight: 1.0,
    },
    {
      san: 'd5',
      label: 'Drive Knight Away',
      explanation: 'Kicks Nc6 backward and opens the long dark diagonal for the bishop.',
      weight: 0.78,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Be7'],
  { eco: 'C51', name: "Evans Gambit: Lasker's Defense", subline: 'Black plays solidly' },
  [
    {
      san: 'd4',
      label: 'Expand Center',
      explanation: 'Gains space and tempo immediately against Black’s e5 pawn.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Be7', 'd4', 'Na5'],
  { eco: 'C51', name: "Evans Gambit: Lasker's ...Na5", subline: 'Black targets the c4 bishop' },
  [
    {
      san: 'Be2',
      label: 'Keep Bishop Pair',
      explanation: 'Quietly saves the bishop while maintaining a huge lead in the center.',
      weight: 1.0,
    },
    {
      san: 'Nxe5',
      label: 'Wild Tactics',
      explanation: 'Attacks f7 sharply—leads to double-edged complications after ...Nxc4.',
      weight: 0.68,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Bd6'],
  { eco: 'C51', name: 'Evans Gambit: Stone-Ware', subline: 'Unusual blockade on d6' },
  [
    {
      san: 'd4',
      label: 'Claim Center',
      explanation: 'Hits the awkward d6 bishop setup while developing smoothly.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bb6'],
  { eco: 'C51', name: 'Evans Gambit Declined', subline: 'Push forward and grab space' },
  [
    {
      san: 'a4',
      label: 'Threaten Trap',
      explanation: 'Threatens a5! forcing Black’s bishop back or creating queenside space.',
      weight: 1.0,
    },
    {
      san: 'b5',
      label: 'Kick the Knight',
      explanation: 'Immediately drives Nc6 away from defending e5.',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bb6', 'a4', 'a6'],
  { eco: 'C51', name: 'Evans Declined: 5...a6', subline: 'Giving the bishop a retreat' },
  [
    {
      san: 'Nc3',
      label: 'Develop & Nd5',
      explanation: 'Prepares Nd5 to harass the b6 bishop and gain lasting initiative.',
      weight: 1.0,
    },
    {
      san: 'O-O',
      label: 'Castle Safely',
      explanation: 'Builds harmonious development before striking the center.',
      weight: 0.74,
    },
  ]
);

// =============================================================================
// 5. TWO KNIGHTS DEFENSE (3...Nf6, C55–C59)
// =============================================================================
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'],
  { eco: 'C55', name: 'Two Knights Defense', subline: 'Counter-attack on e4 invites fireworks' },
  [
    {
      san: 'Ng5',
      label: 'Knight Attack (f7)',
      explanation:
        'Piles onto f7 twice! Launches the Fried Liver, Polerio, and Traxler fireworks.',
      weight: 1.0,
    },
    {
      san: 'd3',
      label: 'Modern Solid Italian',
      explanation:
        'Defends e4 calmly and leads straight toward safe Giuoco Pianissimo positions.',
      weight: 0.9,
    },
    {
      san: 'd4',
      label: 'Scotch Gambit',
      explanation:
        'Sacrifices a pawn for blistering speed and can morph into the Max Lange Attack!',
      weight: 0.7,
    },
    {
      san: 'Nc3',
      label: 'Four Knights Italian',
      explanation: 'Calm development protecting e4 with a piece.',
      weight: 0.56,
    },
  ]
);

// Knight Attack 4.Ng5
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5'],
  { eco: 'C57', name: 'Two Knights: Knight Attack', subline: 'Double threat on f7!' },
  [
    {
      san: 'd5',
      label: 'Block the Diagonal',
      explanation: 'The main classical defense cutting off the c4 bishop from f7.',
      weight: 1.0,
    },
    {
      san: 'Bc5',
      label: 'Traxler Counterattack!',
      explanation: 'Insane counter-sacrifice ignoring f7 to launch a mating assault on f2!',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5'],
  { eco: 'C57', name: 'Two Knights: 4...d5', subline: 'Capture immediately on d5' },
  [
    {
      san: 'exd5',
      label: 'Take Pawn',
      explanation: 'Keeps the attack rolling and forces Black to answer the knight on c6.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5'],
  { eco: 'C57', name: 'Two Knights: 5.exd5', subline: 'Choose your defense wisely!' },
  [
    {
      san: 'Na5',
      label: 'Polerio Defense',
      explanation: 'Best engine & grandmaster reply—sacrifices a pawn for great piece activity.',
      weight: 1.0,
    },
    {
      san: 'Nxd5',
      label: 'Invites Fried Liver!',
      explanation: 'Walks straight into 6.Nxf7! (Fried Liver) or 6.d4! (Lolli Attack).',
      weight: 0.84,
    },
    {
      san: 'Nd4',
      label: 'Fritz Variation',
      explanation: 'Sharp tactical sidestep defending f7 indirectly with counterplay.',
      weight: 0.58,
    },
    {
      san: 'b5',
      label: 'Ulvestad Variation',
      explanation: 'Wild wing sacrifice knocking the c4 bishop off balance.',
      weight: 0.48,
    },
  ]
);

// Fried Liver & Lolli
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5'],
  { eco: 'C57', name: 'Two Knights: 5...Nxd5', subline: 'Two devastating sacrifices on f7!' },
  [
    {
      san: 'Nxf7',
      label: 'Fried Liver Attack!',
      explanation:
        'Classic knight sacrifice dragging Black’s king straight out into the middle of the board!',
      weight: 1.0,
    },
    {
      san: 'd4',
      label: 'Lolli Attack',
      explanation:
        'Even stronger according to engines: opens the e-file while keeping Nxf7 loaded!',
      weight: 0.88,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7'],
  { eco: 'C57', name: 'Fried Liver Attack: 6.Nxf7!', subline: 'Forking Queen & Rook — take or lose!' },
  [
    {
      san: 'Kxf7',
      label: 'Accept Sacrifice',
      explanation:
        'Forced to save the queen and rook—White immediately follows up with 7.Qf3+!',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7'],
  { eco: 'C57', name: 'Fried Liver Attack', subline: 'King exposed on f7 — strike with check!' },
  [
    {
      san: 'Qf3+',
      label: 'Fork King & Knight!',
      explanation:
        'Checks the king while piling onto the pinned d5 knight with both queen and bishop!',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7', 'Qf3+'],
  { eco: 'C57', name: 'Fried Liver: 7.Qf3+', subline: 'Only one move keeps the knight alive' },
  [
    {
      san: 'Ke6',
      label: 'Guard d5 Knight',
      explanation: 'Brave king march defending d5—White piles on even harder with Nc3!',
      weight: 1.0,
    },
    {
      san: 'Kg8',
      label: 'Drops d5 Knight',
      explanation: 'Safer king, but allows 8.Bxd5+ followed by mate!',
      weight: 0.3,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7', 'Qf3+', 'Ke6'],
  { eco: 'C57', name: 'Fried Liver: 7...Ke6', subline: 'Add a third attacker to d5' },
  [
    {
      san: 'Nc3',
      label: 'Triple Attack on d5',
      explanation: 'Piles onto the pinned d5 knight with Queen, Bishop, and Knight!',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7', 'Qf3+', 'Ke6', 'Nc3'],
  { eco: 'C57', name: 'Fried Liver: 8.Nc3', subline: 'Critical defensive choice for Black' },
  [
    {
      san: 'Nb4',
      label: 'Threaten ...Nxc2+',
      explanation: 'Main survival move protecting d5 and counter-attacking c2!',
      weight: 1.0,
    },
    {
      san: 'Nce7',
      label: 'Extra Defender',
      explanation: 'Solidly adds a guard to d5 while White opens the center with 9.d4.',
      weight: 0.78,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7', 'Qf3+', 'Ke6', 'Nc3', 'Nb4'],
  { eco: 'C57', name: 'Fried Liver: 8...Nb4', subline: 'Defend c2 and keep attacking' },
  [
    {
      san: 'O-O',
      label: 'Castle & Attack',
      explanation: 'Brings the rook straight into the onslaught, ignoring the c2 fork.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'd4'],
  { eco: 'C57', name: 'Lolli Attack: 6.d4', subline: 'Positionally ruthless against 5...Nxd5' },
  [
    {
      san: 'exd4',
      label: 'Open e-File',
      explanation: 'Allows White to castle quickly and blast open the center with Re1+.',
      weight: 1.0,
    },
    {
      san: 'Bb4+',
      label: 'Intermediate Check',
      explanation: 'Disrupts White temporarily before the storm arrives.',
      weight: 0.65,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'd4', 'exd4', 'O-O'],
  { eco: 'C57', name: 'Lolli Attack: 7.O-O', subline: 'Threatening Re1+ and Nxf7' },
  [
    {
      san: 'Be7',
      label: 'Prepare Castle',
      explanation: 'Tries to escape, allowing the thunderbolt 8.Nxf7! Kxf7 9.Qf3+.',
      weight: 1.0,
    },
    {
      san: 'Be6',
      label: 'Plug e-File',
      explanation: 'Blocks the e-file immediately to slow down White’s mating threats.',
      weight: 0.76,
    },
  ]
);

// Polerio Defense (5...Na5)
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Na5'],
  { eco: 'C58', name: 'Polerio Defense: 5...Na5', subline: 'Main grandmaster line' },
  [
    {
      san: 'Bb5+',
      label: 'Check & Disrupt',
      explanation: 'Forces Black to block with c6, keeping the attack alive.',
      weight: 1.0,
    },
    {
      san: 'd3',
      label: 'Quiet Option',
      explanation: 'Solid fallback keeping the extra pawn if Black takes on c4.',
      weight: 0.48,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Na5', 'Bb5+', 'c6', 'dxc6', 'bxc6'],
  { eco: 'C58', name: 'Polerio Defense: Main Tabiya', subline: 'Where does the bishop retreat?' },
  [
    {
      san: 'Be2',
      label: 'Modern Mainline',
      explanation: 'Solidest retreat keeping the extra pawn and preparing Nf3–e5 or d3.',
      weight: 1.0,
    },
    {
      san: 'Bd3',
      label: 'Active Diagonal',
      explanation: 'Modern aggressive favorite aiming toward h7 and supporting e4.',
      weight: 0.78,
    },
    {
      san: 'Qf3',
      label: 'Pin c6 Pawn',
      explanation: 'Sharp attacking line tying Black’s rook down on a8!',
      weight: 0.7,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Na5', 'Bb5+', 'c6', 'dxc6', 'bxc6', 'Be2'],
  { eco: 'C59', name: 'Polerio Defense: 8.Be2', subline: 'Kick the g5 knight immediately' },
  [
    {
      san: 'h6',
      label: 'Kick Knight',
      explanation: 'Drives the knight back so Black can win central space with ...e4!',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Na5', 'Bb5+', 'c6', 'dxc6', 'bxc6', 'Be2', 'h6'],
  { eco: 'C59', name: 'Polerio Defense: 8...h6', subline: 'Retreat smoothly to f3' },
  [
    {
      san: 'Nf3',
      label: 'Central Retreat',
      explanation: 'Classic move allowing ...e4 10.Ne5 where White fights actively for the center.',
      weight: 1.0,
    },
    {
      san: 'Nh3',
      label: 'Karpov Retreat',
      explanation: 'Offbeat knight tuck avoiding ...e4 with tempo.',
      weight: 0.5,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Na5', 'Bb5+', 'c6', 'dxc6', 'bxc6', 'Be2', 'h6', 'Nf3', 'e4'],
  { eco: 'C59', name: 'Polerio Defense: 9...e4', subline: 'Jump into the e5 outpost' },
  [
    {
      san: 'Ne5',
      label: 'Active Outpost',
      explanation: 'Establishes a sharp knight on e5 eyeing c6 and f7.',
      weight: 1.0,
    },
  ]
);

// Fritz & Ulvestad Variations
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nd4'],
  { eco: 'C57', name: 'Two Knights: Fritz Variation', subline: 'Dangerous counter-knight on d4' },
  [
    {
      san: 'c3',
      label: 'Kick Knight',
      explanation: 'Challenges the centralized d4 knight immediately.',
      weight: 1.0,
    },
    {
      san: 'd6',
      label: 'Discovered Check Threat',
      explanation: 'Opens lines sharply targeting f7 and d7!',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'b5'],
  { eco: 'C57', name: 'Two Knights: Ulvestad Variation', subline: 'Chaos on the queenside' },
  [
    {
      san: 'Bf1',
      label: 'Best Retreat',
      explanation: 'Keeps the extra pawn while preparing Bxb5+ and Nc3.',
      weight: 1.0,
    },
    {
      san: 'Bxb5',
      label: 'Tactical Grab',
      explanation: 'Allows 6...Qxd5 attacking both g2 and b5!',
      weight: 0.65,
    },
  ]
);

// Traxler Counterattack
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'Bc5'],
  { eco: 'C57', name: 'Traxler Counterattack!', subline: 'Both f7 and f2 are hanging' },
  [
    {
      san: 'Bxf7+',
      label: 'Safest Strike',
      explanation: 'Takes with the bishop first to deny Black’s ...Bxf2+ mating fireworks!',
      weight: 1.0,
    },
    {
      san: 'Nxf7',
      label: 'Accept Chaos',
      explanation: 'Forks queen and rook, but allows the thrilling 5...Bxf2+! sacrifice.',
      weight: 0.78,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'Bc5', 'Bxf7+'],
  { eco: 'C57', name: 'Traxler: 5.Bxf7+', subline: 'King loses castling rights' },
  [
    {
      san: 'Ke7',
      label: 'Best Defense',
      explanation: 'Stays active while White retreats the bishop to b3 or d5.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'Bc5', 'Bxf7+', 'Ke7'],
  { eco: 'C57', name: 'Traxler: 5...Ke7', subline: 'Save the bishop with a huge edge' },
  [
    {
      san: 'Bb3',
      label: 'Safe Retreat',
      explanation: 'Keeps the extra pawn and a safe king position.',
      weight: 1.0,
    },
    {
      san: 'Bd5',
      label: 'Active Block',
      explanation: 'Controls central squares and prepares quick castling.',
      weight: 0.72,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'Bc5', 'Nxf7', 'Bxf2+'],
  { eco: 'C57', name: 'Traxler: 5...Bxf2+!', subline: 'Pure tactical madness' },
  [
    {
      san: 'Kf1',
      label: 'Refuse Sacrifice',
      explanation: 'Cautious retreat sidestepping the wildest king hunts.',
      weight: 1.0,
    },
    {
      san: 'Kxf2',
      label: 'Accept Sacrifice',
      explanation: 'Brings the king forward—brace for 6...Nxe4+ and 7...Qh4!',
      weight: 0.68,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'Bc5', 'Nxf7', 'Bxf2+', 'Kxf2', 'Nxe4+'],
  { eco: 'C57', name: 'Traxler: 6...Nxe4+', subline: 'Where does White’s king hide?' },
  [
    {
      san: 'Kg1',
      label: 'Hide on g1',
      explanation: 'Safest retreat preparing to defend against ...Qh4.',
      weight: 1.0,
    },
    {
      san: 'Ke3',
      label: 'Brave March',
      explanation: 'Risks walking straight into mating nets after ...Qh4.',
      weight: 0.4,
    },
  ]
);

// Modern 4.d3 against Two Knights
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3'],
  { eco: 'C55', name: 'Two Knights: Modern 4.d3', subline: 'Rock-solid anti-Two-Knights' },
  [
    {
      san: 'Bc5',
      label: 'Giuoco Pianissimo',
      explanation: 'Transposes seamlessly straight into the main Giuoco Pianissimo!',
      weight: 1.0,
    },
    {
      san: 'Be7',
      label: 'Quiet Setup',
      explanation: 'Solid bishop retreat keeping the king ready to castle.',
      weight: 0.72,
    },
    {
      san: 'h6',
      label: 'Stop Ng5',
      explanation: 'Denies White the g5 outpost before developing the f8 bishop.',
      weight: 0.56,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Be7'],
  { eco: 'C55', name: 'Two Knights: 4.d3 Be7', subline: 'Calm maneuvering game' },
  [
    {
      san: 'O-O',
      label: 'Castle Safely',
      explanation: 'Secures the king before expanding with c3 or a4.',
      weight: 1.0,
    },
    {
      san: 'Bb3',
      label: 'Save Bishop',
      explanation: 'Tucks the bishop away preemptively from ...Na5.',
      weight: 0.68,
    },
  ]
);

// Scotch Gambit & Max Lange Attack (4.d4)
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4'],
  { eco: 'C56', name: 'Scotch Gambit', subline: 'Fast central attack against Two Knights' },
  [
    {
      san: 'exd4',
      label: 'Accept Pawn',
      explanation: 'Opens the e-file right away while White answers with O-O or e5.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4', 'exd4', 'O-O'],
  { eco: 'C56', name: 'Scotch Gambit: 5.O-O', subline: 'Max Lange Attack or open e-file!' },
  [
    {
      san: 'Nxe4',
      label: 'Grab e4 Pawn',
      explanation: 'Leads straight into fierce e-file pinning tactics after 6.Re1!',
      weight: 1.0,
    },
    {
      san: 'Bc5',
      label: 'Max Lange Attack',
      explanation: 'Sets up the blazing 6.e5 d5! central explosion.',
      weight: 0.85,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4', 'exd4', 'O-O', 'Bc5'],
  { eco: 'C55', name: 'Max Lange Attack', subline: 'Push e5 immediately!' },
  [
    {
      san: 'e5',
      label: 'Central Firestorm',
      explanation: 'Chases the f6 knight and launches classic romantic-era tactics.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4', 'exd4', 'O-O', 'Bc5', 'e5', 'd5'],
  { eco: 'C55', name: 'Max Lange: 6...d5!', subline: 'Counter-blow against the c4 bishop' },
  [
    {
      san: 'exf6',
      label: 'Mainline Capture',
      explanation: 'Creates huge complications on the open e-file after 7...dxc4 8.Re1+.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4', 'exd4', 'O-O', 'Bc5', 'e5', 'd5', 'exf6', 'dxc4', 'Re1+'],
  { eco: 'C55', name: 'Max Lange: 8.Re1+', subline: 'Black’s king is under fire' },
  [
    {
      san: 'Be6',
      label: 'Block Check',
      explanation: 'Best move shielding the king while White continues with Ng5 or fxg7.',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4', 'exd4', 'O-O', 'Nxe4'],
  { eco: 'C56', name: 'Scotch Gambit: 5...Nxe4', subline: 'Pin the knight against the king!' },
  [
    {
      san: 'Re1',
      label: 'Pin on e-File',
      explanation: 'Immediately nails the e4 knight against Black’s king!',
      weight: 1.0,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4', 'exd4', 'O-O', 'Nxe4', 'Re1', 'd5'],
  { eco: 'C56', name: 'Scotch Gambit: 6...d5', subline: 'Take with the bishop!' },
  [
    {
      san: 'Bxd5',
      label: 'Win Piece Back',
      explanation: 'Exploits the pin on the e4 knight: if Qxd5, Nc3 skewers everything!',
      weight: 1.0,
    },
  ]
);

// =============================================================================
// 6. MOVE-3 SIDELINES & BEGINNER TRAPS (C50)
// =============================================================================
// Hungarian Defense
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Be7'],
  { eco: 'C50', name: 'Hungarian Defense', subline: 'Solid but cramped for Black' },
  [
    {
      san: 'd4',
      label: 'Seize the Center',
      explanation: 'Punishes the passive bishop move by claiming immediate space.',
      weight: 1.0,
    },
    {
      san: 'c3',
      label: 'Build Smoothly',
      explanation: 'Prepares d4 securely if you prefer keeping the full pawn duo.',
      weight: 0.62,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Be7', 'd4', 'd6'],
  { eco: 'C50', name: 'Hungarian Defense: 4...d6', subline: 'Claim a permanent space edge' },
  [
    {
      san: 'd5',
      label: 'Drive Knight Back',
      explanation: 'Forces the c6 knight back to b8, cramping Black’s entire army.',
      weight: 1.0,
    },
    {
      san: 'Nc3',
      label: 'Flexible Pressure',
      explanation: 'Maintains central tension with rapid piece development.',
      weight: 0.72,
    },
  ]
);

// Blackburne Shilling Gambit (3...Nd4?!)
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4'],
  { eco: 'C50', name: 'Blackburne Shilling Gambit?!', subline: 'Don’t fall for 4.Nxe5? Qg5!' },
  [
    {
      san: 'Nxd4',
      label: 'Clean Refutation!',
      explanation:
        'Trades off the tricky knight safely and leaves White with a big development lead after ...exd4.',
      weight: 1.0,
    },
    {
      san: 'c3',
      label: 'Kick & Build',
      explanation: 'Also solid—forces the knight to trade or waste another tempo retreating.',
      weight: 0.74,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxd4', 'exd4'],
  { eco: 'C50', name: 'Blackburne Defused', subline: 'Castle fast and take the center' },
  [
    {
      san: 'O-O',
      label: 'Castle Safely',
      explanation: 'White is way ahead in development with an easy plan of c3 and d3.',
      weight: 1.0,
    },
    {
      san: 'c3',
      label: 'Undermine d4',
      explanation: 'Breaks up Black’s overextended d4 pawn immediately.',
      weight: 0.82,
    },
  ]
);

// Rousseau Gambit (3...f5?!)
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'f5'],
  { eco: 'C50', name: 'Rousseau Gambit?!', subline: 'Weakens the kingside diagonal' },
  [
    {
      san: 'd3',
      label: 'Rock-Solid Refutation',
      explanation: 'Calmly protects e4 while keeping Black’s f-file dangerously exposed.',
      weight: 1.0,
    },
    {
      san: 'd4',
      label: 'Punish Immediately',
      explanation: 'Opens the center right through Black’s exposed king!',
      weight: 0.84,
    },
  ]
);

register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'f5', 'd4', 'fxe4'],
  { eco: 'C50', name: 'Rousseau Gambit: 4.d4', subline: 'Strong central reply' },
  [
    {
      san: 'Nxe5',
      label: 'Exploit Weak f7',
      explanation: 'Attacks c6 and threatens Qh5+ / Bf7+ against Black’s exposed king!',
      weight: 1.0,
    },
  ]
);

// Semi-Italian / Paris Defense (3...d6)
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'd6'],
  { eco: 'C50', name: 'Italian Game: Semi-Italian', subline: 'Solid pawn wall on e5–d6' },
  [
    {
      san: 'c3',
      label: 'Build the Center',
      explanation: 'Prepares d4 to claim huge central space against Black’s cramped setup.',
      weight: 1.0,
    },
    {
      san: 'd4',
      label: 'Open Immediately',
      explanation: 'Strikes right away to exploit the extra space and faster piece activity.',
      weight: 0.82,
    },
    {
      san: 'O-O',
      label: 'Castle Safely',
      explanation: 'Tucks the king away smoothly before pushing the center pawns.',
      weight: 0.66,
    },
  ]
);

// Italian Four Knights
register(
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6'],
  { eco: 'C50', name: 'Italian Four Knights', subline: 'Harmonious symmetry' },
  [
    {
      san: 'd3',
      label: 'Quiet Structure',
      explanation: 'Keeps both bishops active and prepares Bg5 or Be3.',
      weight: 1.0,
    },
    {
      san: 'O-O',
      label: 'Castle First',
      explanation: 'Secures the king before committing the d-pawn.',
      weight: 0.72,
    },
  ]
);

// =============================================================================
// 7. SICILIAN DEFENSE ENTRY (kept for sandbox / tests)
// =============================================================================
register(
  ['e4', 'c5', 'Nf3'],
  { eco: 'B27', name: 'Sicilian Defense', subline: 'Choose your Sicilian structure' },
  [
    {
      san: 'd6',
      label: 'Modern Variations',
      explanation:
        'The most mapped road in the Sicilian: controls e5 and prepares the Najdorf, Dragon, or Scheveningen.',
      weight: 1.0,
    },
    {
      san: 'Nc6',
      label: 'Old Sicilian',
      explanation:
        'Develops actively toward d4 and opens paths to the Sveshnikov and Classical lines.',
      weight: 0.86,
    },
    {
      san: 'Nf6',
      label: 'Nimzowitsch Variation',
      explanation: 'Immediately provokes White’s e4 pawn to commit.',
      weight: 0.64,
    },
    {
      san: 'g6',
      label: 'Hyperaccelerated Dragon',
      explanation: 'Fianchettoes the bishop to roar down the long a1–h8 diagonal.',
      weight: 0.56,
    },
  ]
);

// =============================================================================
// EXTENDED REPERTOIRE (deeper main lines and beginner sidelines)
// =============================================================================
for (const node of ITALIAN_REPERTOIRE) {
  register(
    node.moves,
    { eco: node.eco, name: node.name, subline: node.subline },
    node.entries.map(([san, label, explanation], idx) => ({
      san,
      label,
      explanation,
      weight: DEFAULT_WEIGHTS[idx] ?? 0.4,
    }))
  );
}

// =============================================================================
// ONE-TAP FAMOUS ITALIAN VARIATION PRESETS
// =============================================================================
export const FAMOUS_ITALIAN_LINES: OpeningPreset[] = [
  {
    id: 'giuoco-piano',
    title: 'Giuoco Piano (c3–d4)',
    eco: 'C54',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4'],
    tagline: 'Classical center strike',
  },
  {
    id: 'giuoco-pianissimo',
    title: 'Giuoco Pianissimo',
    eco: 'C54',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6', 'O-O'],
    tagline: 'Modern grandmaster squeeze',
  },
  {
    id: 'evans-gambit',
    title: 'Evans Gambit',
    eco: 'C51',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'],
    tagline: 'Sacrifice b4 for blazing speed',
  },
  {
    id: 'moller-attack',
    title: 'Möller Attack',
    eco: 'C54',
    moves: [
      'e4',
      'e5',
      'Nf3',
      'Nc6',
      'Bc4',
      'Bc5',
      'c3',
      'Nf6',
      'd4',
      'exd4',
      'cxd4',
      'Bb4+',
      'Nc3',
      'Nxe4',
      'O-O',
      'Bxc3',
      'd5',
    ],
    tagline: 'Iconic 9.d5! piece sacrifice',
  },
  {
    id: 'fried-liver',
    title: 'Fried Liver Attack',
    eco: 'C57',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7'],
    tagline: 'King hunt starting on f7',
  },
  {
    id: 'polerio-defense',
    title: 'Polerio Defense',
    eco: 'C58',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Na5', 'Bb5+', 'c6', 'dxc6', 'bxc6'],
    tagline: 'Top defense vs 4.Ng5',
  },
  {
    id: 'traxler',
    title: 'Traxler Counterattack',
    eco: 'C57',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'Bc5'],
    tagline: 'Wild f7 vs f2 counter-gambit',
  },
  {
    id: 'max-lange',
    title: 'Max Lange Attack',
    eco: 'C55',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4', 'exd4', 'O-O', 'Bc5'],
    tagline: 'Romantic central firestorm',
  },
  {
    id: 'blackburne-trap',
    title: 'Blackburne Trap',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4'],
    tagline: 'Refute 3...Nd4?! cleanly',
  },
  {
    id: 'hungarian-defense',
    title: 'Hungarian Defense',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Be7'],
    tagline: 'Solid but cramped reply',
  },
];

export function isBookPosition(fen: string): boolean {
  return OPENING_BOOK.has(normalizeFenKey(fen));
}

export function getOpeningPositionInfo(fen: string): OpeningPositionInfo | null {
  const node = OPENING_BOOK.get(normalizeFenKey(fen));
  if (!node) return null;
  return node.info;
}

export function getAllBookPositionChecks(): Array<{
  key: string;
  name: string;
  moves: string[];
  entrySans: string[];
}> {
  return Array.from(OPENING_BOOK.entries()).map(([key, node]) => ({
    key,
    name: node.info.name,
    moves: node.canonicalMoves,
    entrySans: node.entries.map((e) => e.san),
  }));
}

export function getSuggestedMovesForPosition(
  fen: string,
  engineTopMoves?: CandidateMove[]
): SuggestedMove[] {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return [];
  }

  if (chess.isGameOver()) return [];

  const node = OPENING_BOOK.get(normalizeFenKey(fen));
  if (node && node.entries.length > 0) {
    const resolved: SuggestedMove[] = [];
    for (const entry of node.entries) {
      const copy = new Chess(fen);
      try {
        const played = copy.move(entry.san);
        if (!played) continue;
        resolved.push({
          uci: `${played.from}${played.to}${played.promotion ?? ''}`,
          san: played.san,
          from: played.from,
          to: played.to,
          label: entry.label,
          explanation: entry.explanation,
          weight: entry.weight,
          isPrimary: resolved.length === 0,
        });
      } catch {
        // Skip illegal book entry defensively
      }
    }
    if (resolved.length > 0) return resolved;
  }

  if (engineTopMoves && engineTopMoves.length > 0) {
    const legalUcis = new Set(
      chess.moves({ verbose: true }).map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
    );
    const valid = engineTopMoves.filter((m) => legalUcis.has(m.uci)).slice(0, 4);
    if (valid.length > 0) {
      return valid.map((m, idx) => ({
        uci: m.uci,
        san: m.san,
        from: m.from,
        to: m.to,
        label: m.label,
        explanation: m.explanation,
        scoreCp: m.scoreCp,
        weight: DEFAULT_WEIGHTS[idx] ?? 0.45,
        isPrimary: idx === 0,
      }));
    }
  }

  return [];
}
