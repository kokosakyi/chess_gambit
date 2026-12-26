export type BoardSquare = string; // e.g. 'e4', 'f7'

export type PieceCode =
  | 'wK'
  | 'wQ'
  | 'wR'
  | 'wB'
  | 'wN'
  | 'wP'
  | 'bK'
  | 'bQ'
  | 'bR'
  | 'bB'
  | 'bN'
  | 'bP';

export type ArrowVariant = 'plan' | 'threat' | 'idea' | 'engine';
export type HighlightVariant = 'gold' | 'threat' | 'plan' | 'dim';
export type CameraQuadrant =
  | 'full'
  | 'center'
  | 'kingside'
  | 'queenside'
  | 'white-king'
  | 'black-king';

export type NotationMode = 'off' | 'subtle' | 'full';

export interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface ArrowCue {
  id?: string;
  from: BoardSquare;
  to: BoardSquare;
  variant: ArrowVariant;
  /** Appear when narration reaches this word (case-insensitive substring/word match). */
  atWord?: string;
  /** Appear when beat progress reaches 0..1 (fallback if atWord is omitted). */
  atProgress?: number;
}

export interface SquareHighlightCue {
  square: BoardSquare;
  variant: HighlightVariant;
  label?: string;
  pulse?: boolean;
  atWord?: string;
  atProgress?: number;
}

export interface GhostMoveCue {
  id?: string;
  from: BoardSquare;
  to: BoardSquare;
  piece: PieceCode;
  label?: string;
  atWord?: string;
  atProgress?: number;
}

export interface CameraFocus {
  quadrant: CameraQuadrant;
  /** Squares that stay brightly illuminated while surrounding squares gently dim. */
  spotlightSquares?: BoardSquare[];
}

export interface KineticCallout {
  text: string;
  subtext?: string;
  tone: 'idea' | 'warning' | 'trap' | 'success';
  atWord?: string;
  atProgress?: number;
}

export interface MistakeFeedback {
  moveSan: string;
  moveUci: string;
  headline: string;
  voiceover: string;
  refutationArrows?: ArrowCue[];
  ghostMoves?: GhostMoveCue[];
}

export interface CheckpointConfig {
  prompt: string;
  expectedUci: string[];
  expectedSan: string;
  successVoiceover: string;
  hintPieceSquare: BoardSquare;
  hintTargetSquare: BoardSquare;
  commonMistakes: Record<string, MistakeFeedback>;
  fallbackMistakeVoiceover: string;
}

export interface LessonChapter {
  id: string;
  actNumber: number;
  title: string;
  subtitle: string;
  badge: string;
}

export interface LessonBeat {
  id: string;
  chapterId: string;
  title: string;
  fen: string;
  moveSan?: string;
  moveFrom?: BoardSquare;
  moveTo?: BoardSquare;
  /** Beginner-friendly evaluation in centipawns from White's perspective. */
  evalScore: number;
  evalLabel: string;
  voiceover: string;
  estimatedDurationSec: number;
  audioSegmentUrl?: string;
  wordTimings?: WordTiming[];
  arrows: ArrowCue[];
  highlights: SquareHighlightCue[];
  ghosts: GhostMoveCue[];
  camera?: CameraFocus;
  callout?: KineticCallout;
  checkpoint?: CheckpointConfig;
}

export interface SparringStep {
  id: string;
  /** Position before White plays (White is always to move in Italian Game sparring). */
  fen: string;
  prompt: string;
  acceptedMoves: {
    uci: string;
    san: string;
    coachingPraise: string;
    /** Opponent reply SAN (omit on the final step of the line). */
    opponentReplySan?: string;
    opponentReplyComment?: string;
  }[];
  hintPieceSquare: BoardSquare;
  hintTargetSquare: BoardSquare;
  mistakeNudge: string;
}

export interface SparringLine {
  id: string;
  title: string;
  difficulty: 'Core' | 'Trap Check' | 'Punish Mistakes' | 'Gambit' | 'Positional';
  description: string;
  opponentIntro: string;
  steps: SparringStep[];
}

export interface OpeningLesson {
  id: string;
  title: string;
  side: 'white' | 'black';
  eloRange: string;
  durationLabel: string;
  tagline: string;
  status: 'available' | 'coming-soon';
  chapters: LessonChapter[];
  beats: LessonBeat[];
  sparringLines: SparringLine[];
}

export interface AudioManifestEntry {
  audioUrl: string;
  durationSec: number;
  wordTimings: WordTiming[];
}

export type AudioManifest = Record<string, AudioManifestEntry>;

export interface SuggestedMove {
  uci: string;
  san: string;
  from: BoardSquare;
  to: BoardSquare;
  /** Short variation or strategic label, e.g. "Giuoco Piano" or "Develop piece". */
  label: string;
  /** Plain-English explanation of why this road is played. */
  explanation: string;
  scoreCp?: number;
  /** Relative prominence in 0..1 for ring opacity and relevance bar width. */
  weight?: number;
  isPrimary?: boolean;
}

export interface OpeningPositionInfo {
  eco: string;
  name: string;
  subline?: string;
  movesText?: string;
  totalLinesAhead?: number;
}

export interface OpeningPreset {
  id: string;
  title: string;
  eco: string;
  moves: string[];
  tagline: string;
}
