import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  BookOpen,
  Compass,
  Film,
  Lightbulb,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Swords,
} from 'lucide-react';
import { ITALIAN_GAME_LESSON } from './data/italianGameLesson';
import {
  FAMOUS_ITALIAN_LINES,
  getOpeningPositionInfo,
  getSuggestedMovesForPosition,
  isBookPosition,
} from './data/openingSuggestions';
import type {
  ArrowCue,
  AudioManifest,
  GhostMoveCue,
  MistakeFeedback,
  NotationMode,
  OpeningPreset,
  SquareHighlightCue,
  SuggestedMove,
} from './types/lesson';
import { buildEstimatedWordTimings, resolveActiveBeatVisuals } from './utils/cueTimeline';
import {
  checkpointFallbackClipId,
  checkpointMistakeClipId,
  checkpointSuccessClipId,
} from './utils/audioClips';
import { NarratorController } from './engine/narrator';
import { sfx } from './engine/sfx';
import { engineService } from './engine/engineService';
import { analysisFromLines, type EngineAnalysis } from './engine/chessSearch';
import { coachMove, coachPosition, rateAllMoves } from './engine/coach';
import type { ScoredPosition } from './engine/engineService';
import { isWrongVerdict, type MoveReview } from './engine/moveReview';
import type { PositionGuide } from './engine/positionGuide';
import { BoardStage } from './components/BoardStage';
import { TimelineControls } from './components/TimelineControls';
import { CaptionBar } from './components/CaptionBar';
import { SparringView } from './components/SparringView';
import { CatalogDialog } from './components/CatalogDialog';
import { AllMovesList } from './components/AllMovesList';
import { MoveReviewBody, VERDICT_LABEL } from './components/MoveReviewBody';
import { PositionGuideCard } from './components/PositionGuideCard';

type AppMode = 'film' | 'sparring';
type ThemeChoice = 'system' | 'light' | 'dark';

interface SandboxState {
  /** Positions visited so far; the last one is on the board. */
  fenStack: string[];
  /** moveStack[i] leads from fenStack[i] to fenStack[i + 1]. */
  moveStack: string[];
  analysis: EngineAnalysis | null;
  analyzing: boolean;
  /** Explanation of the last move, when it was played by the user. */
  review: MoveReview | null;
  /** Plans and pitfalls, once the position is out of the book. */
  guide: PositionGuide | null;
  /** The user chose to carry on after a wrong move. */
  playOn: boolean;
}

export function App() {
  const lesson = ITALIAN_GAME_LESSON;
  const narratorRef = useRef<NarratorController | null>(null);
  if (!narratorRef.current) {
    narratorRef.current = new NarratorController();
  }

  const [appMode, setAppMode] = useState<AppMode>('film');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>('system');
  const [notationMode, setNotationMode] = useState<NotationMode>('subtle');
  const [lockFullBoard, setLockFullBoard] = useState(true);

  // Audio & player state
  const [manifest, setManifest] = useState<AudioManifest>({});
  const [beatIndex, setBeatIndex] = useState(0);
  const [beatProgress, setBeatProgress] = useState(0);
  const [activeWordIndex, setActiveWordIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);

  // Checkpoint state
  const [checkpointState, setCheckpointState] = useState<
    'idle' | 'awaiting' | 'mistake' | 'solved'
  >('idle');
  const [mistakeFeedback, setMistakeFeedback] = useState<MistakeFeedback | null>(null);
  const [checkpointReview, setCheckpointReview] = useState<MoveReview | null>(null);
  const checkpointAttempt = useRef(0);
  const [checkpointBoardFen, setCheckpointBoardFen] = useState<string | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);

  // Sandbox "What if?" interrupt state
  const [sandbox, setSandbox] = useState<SandboxState | null>(null);

  // Opening Atlas-style next-move road suggestions
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [hoveredSuggestionUci, setHoveredSuggestionUci] = useState<string | null>(null);
  const [scored, setScored] = useState<({ fen: string } & ScoredPosition) | null>(null);

  // Centralized polite screen-reader announcement
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const currentBeat = lesson.beats[beatIndex];
  const currentChapter = useMemo(
    () => lesson.chapters.find((c) => c.id === currentBeat.chapterId) ?? lesson.chapters[0],
    [lesson.chapters, currentBeat.chapterId]
  );

  // Apply explicit theme override on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (themeChoice === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', themeChoice);
    }
  }, [themeChoice]);

  // Attempt to load optional studio audio manifest if present
  useEffect(() => {
    let active = true;
    fetch(`/audio/${lesson.id}/manifest.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AudioManifest | null) => {
        if (active && data) {
          setManifest(data);
        }
      })
      .catch(() => {
        // Prototype TTS fallback stays active
      });
    return () => {
      active = false;
    };
  }, [lesson.id]);

  // Clean up narrator and worker on unmount
  useEffect(() => {
    return () => {
      narratorRef.current?.stop();
      engineService.dispose();
    };
  }, []);

  const wordTimings = useMemo(() => {
    const studio = manifest[currentBeat.id]?.wordTimings;
    if (studio && studio.length > 0) return studio;
    return buildEstimatedWordTimings(currentBeat.voiceover, currentBeat.estimatedDurationSec);
  }, [manifest, currentBeat]);

  const activeVisuals = useMemo(
    () => resolveActiveBeatVisuals(currentBeat, beatProgress, wordTimings),
    [currentBeat, beatProgress, wordTimings]
  );

  const playSoundForBeat = useCallback((idx: number) => {
    const b = lesson.beats[idx];
    if (!b?.moveSan) return;
    if (b.moveSan.includes('+') || b.moveSan.includes('#')) sfx.playCheck();
    else if (b.moveSan.includes('x')) sfx.playCapture();
    else sfx.playMove();
  }, [lesson.beats]);

  const resetBeatOverlays = useCallback(() => {
    setCheckpointState('idle');
    checkpointAttempt.current++;
    setMistakeFeedback(null);
    setCheckpointReview(null);
    setCheckpointBoardFen(null);
    setHintLevel(0);
    setSandbox(null);
  }, []);

  const startBeatPlayback = useCallback(
    (idx: number, startProgress = 0, playMoveAudio = true) => {
      const targetBeat = lesson.beats[idx];
      if (!targetBeat || !narratorRef.current) return;

      resetBeatOverlays();
      setBeatIndex(idx);
      setBeatProgress(startProgress);
      setActiveWordIndex(0);
      setIsPlaying(true);

      if (playMoveAudio && startProgress < 0.05) {
        playSoundForBeat(idx);
      }

      narratorRef.current.playBeat({
        beatId: targetBeat.id,
        text: targetBeat.voiceover,
        estimatedDurationSec: targetBeat.estimatedDurationSec,
        speed,
        voiceMuted,
        startProgress,
        manifest,
        callbacks: {
          onProgress: (progress, wordIdx) => {
            setBeatProgress(progress);
            setActiveWordIndex(wordIdx);
          },
          onComplete: () => {
            if (targetBeat.checkpoint) {
              setIsPlaying(false);
              setCheckpointState('awaiting');
              setLiveAnnouncement(`Your turn: ${targetBeat.checkpoint.prompt}`);
              return;
            }
            if (idx < lesson.beats.length - 1) {
              startBeatPlayback(idx + 1, 0, true);
            } else {
              setIsPlaying(false);
              setBeatProgress(1);
              setLiveAnnouncement('Episode complete! Ready for Guided Sparring.');
            }
          },
        },
      });
    },
    [lesson.beats, manifest, playSoundForBeat, resetBeatOverlays, speed, voiceMuted]
  );

  const goToBeatStatic = useCallback(
    (idx: number) => {
      narratorRef.current?.stop();
      resetBeatOverlays();
      setBeatIndex(idx);
      setBeatProgress(1);
      setActiveWordIndex(0);
      setIsPlaying(false);
      playSoundForBeat(idx);
      const b = lesson.beats[idx];
      if (b?.checkpoint) {
        setCheckpointState('awaiting');
      }
    },
    [lesson.beats, playSoundForBeat, resetBeatOverlays]
  );

  const handleTogglePlay = () => {
    if (sandbox) {
      setSandbox(null);
      startBeatPlayback(beatIndex, beatProgress >= 0.98 ? 0 : beatProgress, false);
      return;
    }

    if (isPlaying) {
      narratorRef.current?.pause();
      setIsPlaying(false);
    } else if (beatProgress > 0 && beatProgress < 0.99) {
      narratorRef.current?.resume();
      setIsPlaying(true);
    } else {
      startBeatPlayback(beatIndex, 0, true);
    }
  };

  const handleSpeedChange = (newSpeed: number) => {
    setSpeed(newSpeed);
    narratorRef.current?.setSpeed(newSpeed);
  };

  const handleToggleVoiceMute = () => {
    const next = !voiceMuted;
    setVoiceMuted(next);
    narratorRef.current?.setVoiceMuted(next);
  };

  const handleToggleSfxMute = () => {
    const next = !sfxMuted;
    setSfxMuted(next);
    sfx.setMuted(next);
  };

  const handleScrub = (overallNorm: number) => {
    const clamped = Math.min(0.999, Math.max(0, overallNorm));
    const exact = clamped * lesson.beats.length;
    const targetIdx = Math.min(lesson.beats.length - 1, Math.floor(exact));
    const subProg = exact - targetIdx;

    if (isPlaying) {
      startBeatPlayback(targetIdx, subProg, false);
    } else {
      narratorRef.current?.stop();
      resetBeatOverlays();
      setBeatIndex(targetIdx);
      setBeatProgress(subProg);
    }
  };

  /** Shows a sandbox position and fetches everything the coach has to say about it. */
  const openSandbox = useCallback((fenStack: string[], moveStack: string[], explain: boolean) => {
    const fen = fenStack[fenStack.length - 1];
    const lastMove = moveStack[moveStack.length - 1];
    setSandbox({
      fenStack,
      moveStack,
      analysis: null,
      analyzing: true,
      review: null,
      guide: null,
      playOn: false,
    });
    // fenStack is a fresh array per visit, so it identifies this exact request.
    const update = (patch: Partial<SandboxState>) =>
      setSandbox((curr) => (curr?.fenStack === fenStack ? { ...curr, ...patch } : curr));

    const review =
      explain && lastMove
        ? coachMove(fenStack[fenStack.length - 2], lastMove).catch(() => null)
        : Promise.resolve(null);
    void Promise.all([engineService.evaluate(fen).catch(() => null), review]).then(
      ([analysis, moveReview]) => {
        update({ analysis, review: moveReview, analyzing: false });
        if (moveReview) setLiveAnnouncement(moveReview.spoken);
        else if (analysis) {
          setLiveAnnouncement(`What if analysis: ${analysis.beginnerLabel}. ${analysis.explanation}`);
        }
      }
    );
    if (!isBookPosition(fen)) {
      void coachPosition(fen)
        .then((guide) => update({ guide }))
        .catch(() => undefined);
    }
  }, []);

  // Handle user moves on the board (either Checkpoint or Sandbox Interrupt!)
  const handleBoardMove = useCallback(
    (from: string, to: string) => {
      const baseFen = sandbox
        ? sandbox.fenStack[sandbox.fenStack.length - 1]
        : checkpointBoardFen ?? currentBeat.fen;

      const chess = new Chess(baseFen);
      const moveObj = chess.move({ from: from as Square, to: to as Square, promotion: 'q' });
      if (!moveObj) return;

      const uci = `${from}${to}${moveObj.promotion ?? ''}`;

      // Case 1: Active Checkpoint ("Your Turn")
      if (!sandbox && currentBeat.checkpoint && checkpointState !== 'solved') {
        const cp = currentBeat.checkpoint;
        if (cp.expectedUci.includes(uci)) {
          sfx.playSuccess();
          setCheckpointBoardFen(chess.fen());
          setCheckpointState('solved');
          checkpointAttempt.current++;
          setMistakeFeedback(null);
          setCheckpointReview(null);
          setHintLevel(0);
          narratorRef.current?.speakOneShot(
            cp.successVoiceover,
            speed,
            voiceMuted,
            checkpointSuccessClipId(currentBeat.id),
            manifest
          );
          setLiveAnnouncement(`Great move! ${cp.successVoiceover}`);
          return;
        }

        // Curated beginner mistakes have studio audio; every other move is explained
        // from the scored move list, so no wrong move gets a generic answer.
        sfx.playMistake();
        const curated = cp.commonMistakes[uci] ?? null;
        const attempt = ++checkpointAttempt.current;
        setMistakeFeedback(curated);
        setCheckpointReview(null);
        setCheckpointState('mistake');
        if (curated) {
          narratorRef.current?.speakOneShot(
            curated.voiceover,
            speed,
            voiceMuted,
            checkpointMistakeClipId(currentBeat.id, uci),
            manifest
          );
          setLiveAnnouncement(`${curated.headline}. ${curated.voiceover}`);
        }
        const sayFallback = () => {
          narratorRef.current?.speakOneShot(
            cp.fallbackMistakeVoiceover,
            speed,
            voiceMuted,
            checkpointFallbackClipId(currentBeat.id),
            manifest
          );
          setLiveAnnouncement(cp.fallbackMistakeVoiceover);
        };
        void coachMove(baseFen, uci)
          .then((review) => {
            if (checkpointAttempt.current !== attempt) return;
            setCheckpointReview(review);
            if (curated) return;
            if (!review) {
              sayFallback();
              return;
            }
            narratorRef.current?.speakOneShot(review.spoken, speed, voiceMuted);
            setLiveAnnouncement(review.spoken);
          })
          .catch(() => {
            if (checkpointAttempt.current === attempt && !curated) sayFallback();
          });
        return;
      }

      // Case 2: Sandbox Interrupt ("What If?") during Watch Mode
      narratorRef.current?.pause();
      setIsPlaying(false);

      if (moveObj.san.includes('+')) sfx.playCheck();
      else if (moveObj.captured) sfx.playCapture();
      else sfx.playMove();

      openSandbox(
        [...(sandbox ? sandbox.fenStack : [baseFen]), chess.fen()],
        [...(sandbox ? sandbox.moveStack : []), uci],
        true
      );
    },
    [checkpointBoardFen, checkpointState, currentBeat.checkpoint, currentBeat.fen, currentBeat.id, manifest, openSandbox, sandbox, speed, voiceMuted]
  );

  const undoSandboxMove = () => {
    if (!sandbox) return;
    if (sandbox.fenStack.length <= 2) {
      setSandbox(null);
      return;
    }
    openSandbox(sandbox.fenStack.slice(0, -1), sandbox.moveStack.slice(0, -1), false);
  };

  const playUciMove = (uci: string) => handleBoardMove(uci.slice(0, 2), uci.slice(2, 4));

  // Derive board visuals depending on active mode (Sandbox vs Mistake vs Timeline)
  const displayFen = sandbox
    ? sandbox.fenStack[sandbox.fenStack.length - 1]
    : checkpointBoardFen ?? currentBeat.fen;

  const lastSandboxMove = sandbox?.moveStack[sandbox.moveStack.length - 1];
  const displayLastMove = sandbox
    ? lastSandboxMove
      ? { from: lastSandboxMove.slice(0, 2), to: lastSandboxMove.slice(2, 4) }
      : null
    : currentBeat.moveFrom && currentBeat.moveTo
      ? { from: currentBeat.moveFrom, to: currentBeat.moveTo }
      : null;
  // After a wrong move by the student, show only the explanation until they decide.
  const needsRetry = Boolean(sandbox?.review?.isWrong && sandbox.review.byStudent && !sandbox.playOn);

  let displayArrows: ArrowCue[] = activeVisuals.arrows;
  let displayHighlights: SquareHighlightCue[] = activeVisuals.highlights;
  let displayGhosts: GhostMoveCue[] = activeVisuals.ghosts;

  if (sandbox) {
    displayGhosts = [];
    displayHighlights = [];
    displayArrows =
      sandbox.analysis?.bestFrom && sandbox.analysis?.bestTo
        ? [{ from: sandbox.analysis.bestFrom, to: sandbox.analysis.bestTo, variant: 'engine' }]
        : [];
  } else if (checkpointState === 'mistake') {
    displayArrows =
      mistakeFeedback?.refutationArrows ??
      checkpointReview?.arrows.filter((arrow) => arrow.variant === 'threat') ??
      [];
    displayGhosts = mistakeFeedback?.ghostMoves ?? checkpointReview?.ghosts ?? [];
  } else if (checkpointState === 'awaiting' && currentBeat.checkpoint) {
    if (hintLevel >= 1) {
      displayHighlights = [
        ...displayHighlights,
        {
          square: currentBeat.checkpoint.hintPieceSquare,
          variant: 'gold',
          pulse: true,
          label: 'Use this piece',
        },
      ];
    }
    if (hintLevel >= 2) {
      displayArrows = [
        {
          from: currentBeat.checkpoint.hintPieceSquare,
          to: currentBeat.checkpoint.hintTargetSquare,
          variant: 'plan',
        },
      ];
    }
  }

  const displayEvalScore = sandbox?.analysis?.scoreCp ?? currentBeat.evalScore;
  const displayEvalLabel = sandbox?.analysis?.beginnerLabel ?? currentBeat.evalLabel;
  const isAtCheckpointLock = Boolean(currentBeat.checkpoint && checkpointState === 'awaiting');
  const isLastBeat = beatIndex === lesson.beats.length - 1;

  // Score every legal move in the displayed position (instant for book positions)
  useEffect(() => {
    let cancelled = false;
    void engineService
      .score(displayFen)
      .then((result) => {
        if (!cancelled) setScored({ fen: displayFen, ...result });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [displayFen]);

  const ratedMoves = useMemo(
    () => (scored?.fen === displayFen ? rateAllMoves(displayFen, scored.lines) : []),
    [displayFen, scored]
  );
  const riskyUcis = useMemo(
    () => new Set(ratedMoves.filter((m) => isWrongVerdict(m.verdict)).map((m) => m.uci)),
    [ratedMoves]
  );

  const liveSuggestions: SuggestedMove[] = useMemo(() => {
    const engineMoves =
      scored?.fen === displayFen ? analysisFromLines(displayFen, scored.lines).topMoves : undefined;
    return getSuggestedMovesForPosition(displayFen, engineMoves);
  }, [displayFen, scored]);

  const positionInfo = useMemo(() => getOpeningPositionInfo(displayFen), [displayFen]);
  const lastKnownName = useMemo(() => {
    for (const fen of [...(sandbox?.fenStack ?? [])].reverse()) {
      const info = getOpeningPositionInfo(fen);
      if (info) return info.name;
    }
    return null;
  }, [sandbox?.fenStack]);

  const jumpToVariation = useCallback((preset: OpeningPreset) => {
    narratorRef.current?.pause();
    setIsPlaying(false);
    setCheckpointState('idle');
    checkpointAttempt.current++;
    setMistakeFeedback(null);
    setCheckpointReview(null);
    setCheckpointBoardFen(null);
    setHintLevel(0);

    const chess = new Chess();
    const stack: string[] = [chess.fen()];
    const moves: string[] = [];
    for (const san of preset.moves) {
      const played = chess.move(san);
      if (!played) break;
      stack.push(chess.fen());
      moves.push(`${played.from}${played.to}${played.promotion ?? ''}`);
    }

    sfx.playMove();
    openSandbox(stack, moves, false);
    setLiveAnnouncement(`Loaded ${preset.title} (${preset.eco}). ${preset.tagline}`);
  }, [openSandbox]);

  // Never spoil unsolved or mistake-state checkpoints with road overlays
  const activeSuggestions =
    showSuggestions && !isAtCheckpointLock && checkpointState !== 'mistake' && !needsRetry
      ? liveSuggestions
      : [];
  const primarySuggestion = activeSuggestions[0] ?? null;
  const altSuggestions = activeSuggestions.slice(1);

  return (
    <div className="app-shell">
      <a href="#main-stage" className="skip-link visually-hidden">
        Skip to main board
      </a>

      {/* Centralized Live Region for Screen Readers */}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-badge" aria-hidden="true">
            ♞
          </div>
          <div>
            <h1 className="brand-title">Chess Decoded: Openings</h1>
            <p className="brand-subtitle">
              Episode 1 · {lesson.title} ({lesson.eloRange})
            </p>
          </div>
        </div>

        <nav className="topbar-actions" aria-label="Primary controls">
          <button
            type="button"
            className={`pill-btn ${appMode === 'film' ? 'active' : ''}`}
            onClick={() => {
              setAppMode('film');
            }}
          >
            <Film size={15} aria-hidden="true" />
            <span>Explainer Film</span>
          </button>

          <button
            type="button"
            className={`pill-btn ${appMode === 'sparring' ? 'active' : ''}`}
            onClick={() => {
              narratorRef.current?.stop();
              setIsPlaying(false);
              setAppMode('sparring');
            }}
          >
            <Swords size={15} aria-hidden="true" />
            <span>Guided Sparring</span>
          </button>

          <button
            type="button"
            className="pill-btn"
            onClick={() => {
              narratorRef.current?.pause();
              setIsPlaying(false);
              setCatalogOpen(true);
            }}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Openings Pack</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() =>
              setNotationMode((prev) =>
                prev === 'subtle' ? 'full' : prev === 'full' ? 'off' : 'subtle'
              )
            }
            title="Cycle chess notation visibility"
          >
            <span>Notation: {notationMode}</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() => setLockFullBoard((v) => !v)}
            aria-pressed={lockFullBoard}
            title="Toggle dynamic camera zooms"
          >
            {lockFullBoard ? <Maximize2 size={14} aria-hidden="true" /> : <Minimize2 size={14} aria-hidden="true" />}
            <span>{lockFullBoard ? 'Full Board' : 'Auto Zoom'}</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            aria-label="Cycle color theme"
            onClick={() =>
              setThemeChoice((prev) =>
                prev === 'system' ? 'dark' : prev === 'dark' ? 'light' : 'system'
              )
            }
          >
            {themeChoice === 'dark' ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
            <span>{themeChoice}</span>
          </button>
        </nav>
      </header>

      <main id="main-stage" tabIndex={-1}>
        {appMode === 'sparring' ? (
          <SparringView
            lines={lesson.sparringLines}
            notationMode={notationMode}
            onSpeak={(text, clipId) =>
              narratorRef.current?.speakOneShot(text, speed, voiceMuted, clipId, manifest)
            }
            onAnnounce={setLiveAnnouncement}
            onBackToFilm={() => setAppMode('film')}
          />
        ) : (
          <div className="workspace-grid">
            {/* Left Column: Board Theater + Timeline + Captions */}
            <div className="stage-column">
              <div className="stage-card">
                <div className="stage-header-row">
                  <span className="chapter-pill">
                    <span>{currentChapter.badge}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentBeat.title}</span>
                  </span>

                  <div className="controls-group">
                    {notationMode !== 'off' && currentBeat.moveSan && (
                      <span className="notation-chip" title="Current beat move">
                        {currentBeat.moveSan}
                      </span>
                    )}
                    <span className="eval-chip">{displayEvalLabel}</span>
                  </div>
                </div>

                <BoardStage
                  fen={displayFen}
                  interactive={true}
                  lastMove={displayLastMove}
                  arrows={displayArrows}
                  highlights={displayHighlights}
                  ghosts={displayGhosts}
                  camera={sandbox ? { quadrant: 'full' } : currentBeat.camera}
                  lockFullBoard={lockFullBoard || !isPlaying}
                  callout={sandbox ? null : activeVisuals.callout}
                  notationMode={notationMode}
                  evalScore={displayEvalScore}
                  evalLabel={displayEvalLabel}
                  onUserMove={handleBoardMove}
                  suggestions={activeSuggestions}
                  hoveredSuggestionUci={hoveredSuggestionUci}
                  onHoverSuggestion={setHoveredSuggestionUci}
                  onPlaySuggestion={(move) => handleBoardMove(move.from, move.to)}
                  showSuggestions={showSuggestions}
                  onToggleSuggestions={() => setShowSuggestions((v) => !v)}
                />

                <TimelineControls
                  isPlaying={isPlaying}
                  isDisabledForCheckpoint={isAtCheckpointLock}
                  currentBeatIndex={beatIndex}
                  totalBeats={lesson.beats.length}
                  beatProgress={beatProgress}
                  speed={speed}
                  voiceMuted={voiceMuted}
                  sfxMuted={sfxMuted}
                  onTogglePlay={handleTogglePlay}
                  onPrevBeat={() => {
                    if (beatIndex > 0) startBeatPlayback(beatIndex - 1, 0, true);
                  }}
                  onNextBeat={() => {
                    if (beatIndex < lesson.beats.length - 1) {
                      startBeatPlayback(beatIndex + 1, 0, true);
                    }
                  }}
                  onRestartBeat={() => startBeatPlayback(beatIndex, 0, true)}
                  onScrubProgress={handleScrub}
                  onSpeedChange={handleSpeedChange}
                  onToggleVoiceMute={handleToggleVoiceMute}
                  onToggleSfxMute={handleToggleSfxMute}
                />
              </div>

              <CaptionBar
                currentBeat={currentBeat}
                activeWordIndex={activeWordIndex}
                allBeats={lesson.beats}
                studioAudioLoaded={Boolean(manifest[currentBeat.id])}
              />
            </div>

            {/* Right Column: Interactive Coach, Sandbox Inspector, Chapters */}
            <aside className="panel-column" aria-label="Interactive coach and lesson chapters">
              {/* Sandbox "What If?" Interrupt Card */}
              {sandbox && (
                <section
                  className={`status-card ${needsRetry ? 'mistake' : 'sandbox'}`}
                  aria-label="What if exploration mode"
                >
                  <span className="status-badge">
                    <Compass size={14} aria-hidden="true" />
                    <span>
                      {sandbox.review
                        ? `${sandbox.review.byStudent ? 'Your move' : 'Black’s move'}: ${VERDICT_LABEL[sandbox.review.verdict]}`
                        : 'Exploring “What If?” Sandbox'}
                    </span>
                  </span>
                  <h2>
                    {sandbox.analyzing
                      ? 'Checking your move…'
                      : sandbox.review?.headline ?? sandbox.analysis?.beginnerLabel}
                  </h2>
                  {sandbox.review ? (
                    <MoveReviewBody
                      review={sandbox.review}
                      fenBefore={sandbox.fenStack[sandbox.fenStack.length - 2]}
                    />
                  ) : (
                    <p style={{ margin: '0.25rem 0 0.75rem', fontSize: '0.92rem' }}>
                      {sandbox.analyzing
                        ? 'Looking at the best replies and loose pieces…'
                        : sandbox.analysis?.explanation}
                    </p>
                  )}
                  {needsRetry && (
                    <div className="controls-group" style={{ marginBottom: '0.5rem' }}>
                      <button type="button" className="primary-btn" onClick={undoSandboxMove}>
                        <RotateCcw size={14} aria-hidden="true" />
                        <span>Take it back</span>
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setSandbox((curr) => (curr ? { ...curr, playOn: true } : curr))}
                      >
                        Play on anyway
                      </button>
                    </div>
                  )}
                  <div className="controls-group">
                    <button
                      type="button"
                      className={needsRetry ? 'icon-btn' : 'primary-btn'}
                      onClick={() => {
                        setSandbox(null);
                        startBeatPlayback(beatIndex, beatProgress >= 0.98 ? 0 : beatProgress, false);
                      }}
                    >
                      Resume Lesson
                    </button>
                    {!needsRetry && sandbox.fenStack.length > 1 && (
                      <button type="button" className="icon-btn" onClick={undoSandboxMove}>
                        <RotateCcw size={14} aria-hidden="true" />
                        <span>Undo Move</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setSandbox(null)}
                    >
                      Reset Position
                    </button>
                  </div>
                </section>
              )}

              {sandbox?.guide && !needsRetry && (
                <PositionGuideCard
                  guide={sandbox.guide}
                  title={
                    sandbox.review?.isWrong && !sandbox.review.byStudent
                      ? 'Black went wrong. Make it count'
                      : 'You are past the opening book'
                  }
                  lastKnownName={lastKnownName}
                  onPlay={playUciMove}
                  onHover={setHoveredSuggestionUci}
                />
              )}

              {/* Checkpoint ("Your Turn!") Card */}
              {!sandbox && currentBeat.checkpoint && (
                <section
                  className={`status-card ${checkpointState === 'mistake' ? 'mistake' : ''}`}
                  aria-label="Interactive checkpoint"
                >
                  <span className="status-badge">
                    <Sparkles size={14} aria-hidden="true" />
                    <span>
                      {checkpointState === 'solved'
                        ? 'Great Move!'
                        : checkpointState === 'mistake'
                          ? checkpointReview && !checkpointReview.isWrong
                            ? 'Playable, but Not This Lesson'
                            : 'Not Quite — Try Again'
                          : 'Your Turn'}
                    </span>
                  </span>

                  <h2>
                    {checkpointState === 'mistake'
                      ? mistakeFeedback?.headline ?? checkpointReview?.headline ?? 'Checking your move…'
                      : currentBeat.checkpoint.prompt}
                  </h2>

                  {checkpointState === 'mistake' && (
                    <>
                      {mistakeFeedback && (
                        <p style={{ margin: '0.25rem 0 0.7rem', fontSize: '0.92rem' }}>
                          {mistakeFeedback.voiceover}
                        </p>
                      )}
                      {checkpointReview && (
                        <MoveReviewBody review={checkpointReview} fenBefore={currentBeat.fen} />
                      )}
                      <p style={{ margin: '0.5rem 0 0', fontSize: '0.92rem' }}>
                        <strong>Your task:</strong> {currentBeat.checkpoint.prompt}
                      </p>
                    </>
                  )}

                  {checkpointState === 'solved' && (
                    <p style={{ margin: '0.25rem 0 0.7rem', fontSize: '0.92rem' }}>
                      {currentBeat.checkpoint.successVoiceover}
                    </p>
                  )}

                  <div className="controls-group" style={{ marginTop: '0.6rem' }}>
                    {checkpointState === 'solved' ? (
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={() => {
                          if (beatIndex < lesson.beats.length - 1) {
                            startBeatPlayback(beatIndex + 1, 0, true);
                          }
                        }}
                      >
                        Continue Film →
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => {
                            setCheckpointState('awaiting');
                            checkpointAttempt.current++;
                            setMistakeFeedback(null);
                            setCheckpointReview(null);
                            setHintLevel((prev) => (prev < 2 ? ((prev + 1) as 1 | 2) : 2));
                          }}
                        >
                          <Lightbulb size={15} aria-hidden="true" />
                          <span>
                            {hintLevel === 0
                              ? 'Hint 1: Show Piece'
                              : hintLevel === 1
                                ? 'Hint 2: Show Arrow'
                                : 'Hint Active'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => {
                            if (beatIndex < lesson.beats.length - 1) {
                              startBeatPlayback(beatIndex + 1, 0, true);
                            }
                          }}
                        >
                          Skip Step
                        </button>
                      </>
                    )}
                  </div>
                </section>
              )}

              {/* Ready to Play / Sandbox Tip Card */}
              {!sandbox && !currentBeat.checkpoint && (
                <section className="panel-card">
                  <h2>
                    {isLastBeat
                      ? 'Ready to Test It Live?'
                      : 'Interactive Anytime'}
                  </h2>
                  <p style={{ margin: '0.2rem 0 0.75rem', fontSize: '0.9rem', color: 'var(--muted)' }}>
                    {isLastBeat
                      ? 'You watched the whole Italian Game blueprint. Lock it in with 3 quick beginner sparring drills!'
                      : 'Hit Play for the voiceover film, or drag any piece directly on the board right now to ask “What if?” and see the engine’s plain-English reply.'}
                  </p>
                  <div className="controls-group">
                    {!isPlaying && beatIndex === 0 && beatProgress === 0 && (
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={() => startBeatPlayback(0, 0, true)}
                      >
                        Start Episode 1
                      </button>
                    )}
                    <button
                      type="button"
                      className={isLastBeat ? 'primary-btn' : 'icon-btn'}
                      onClick={() => {
                        narratorRef.current?.stop();
                        setIsPlaying(false);
                        setAppMode('sparring');
                      }}
                    >
                      <Swords size={15} aria-hidden="true" />
                      <span>Launch Guided Sparring</span>
                    </button>
                  </div>
                </section>
              )}

              {/* Opening Atlas-inspired Next-Move Suggestion & Roads Ahead Card */}
              {!isAtCheckpointLock && checkpointState !== 'mistake' && !needsRetry && (primarySuggestion || positionInfo) && (
                <section className="panel-card atlas-suggest-card" aria-label="Suggested next moves and Italian variations">
                  {positionInfo && (
                    <div className="atlas-pos-header">
                      <span className="atlas-eco-badge">
                        {positionInfo.eco} · you are on
                      </span>
                      <h2 className="atlas-pos-title">{positionInfo.name}</h2>
                      {positionInfo.movesText && (
                        <p className="atlas-pos-moves">{positionInfo.movesText}</p>
                      )}
                    </div>
                  )}

                  {primarySuggestion && (
                    <div className="atlas-primary-box">
                      <div className="atlas-primary-top">
                        <div>
                          <span className="atlas-eyebrow">The atlas suggests</span>
                          <div className="atlas-primary-move-row">
                            <strong className="atlas-primary-san">{primarySuggestion.san}</strong>
                            <span className="atlas-primary-label">{primarySuggestion.label}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="atlas-take-btn"
                          onMouseEnter={() => setHoveredSuggestionUci(primarySuggestion.uci)}
                          onMouseLeave={() => setHoveredSuggestionUci(null)}
                          onClick={() => handleBoardMove(primarySuggestion.from, primarySuggestion.to)}
                        >
                          Take this road
                        </button>
                      </div>
                      <p className="atlas-primary-desc">{primarySuggestion.explanation}</p>
                    </div>
                  )}

                  {altSuggestions.length > 0 && (
                    <div className="atlas-roads-section">
                      <h3 className="atlas-roads-heading">
                        Roads from here ({activeSuggestions.length})
                      </h3>
                      <ul className="atlas-road-list">
                        {altSuggestions.map((move) => {
                          const isHovered = hoveredSuggestionUci === move.uci;
                          const pct = Math.round((move.weight ?? 0.5) * 100);
                          return (
                            <li key={move.uci}>
                              <button
                                type="button"
                                className={`atlas-road-btn ${isHovered ? 'hovered' : ''}`}
                                onMouseEnter={() => setHoveredSuggestionUci(move.uci)}
                                onMouseLeave={() => setHoveredSuggestionUci(null)}
                                onFocus={() => setHoveredSuggestionUci(move.uci)}
                                onBlur={() => setHoveredSuggestionUci(null)}
                                onClick={() => handleBoardMove(move.from, move.to)}
                              >
                                <span className="atlas-road-meta">
                                  <strong className="atlas-road-san">{move.san}</strong>
                                  <span className="atlas-road-label">{move.label}</span>
                                </span>
                                <span className="atlas-road-why">
                                  {riskyUcis.has(move.uci) && <strong className="risky-tag">Risky</strong>}
                                  {move.explanation}
                                </span>
                                <span className="atlas-road-track" aria-hidden="true">
                                  <span
                                    className="atlas-road-fill"
                                    style={{ width: `${pct}%` }}
                                  />
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {ratedMoves.length > 0 && <AllMovesList moves={ratedMoves} onPlay={playUciMove} />}

                  <div className="atlas-presets-section">
                    <h3 className="atlas-roads-heading">Italian variations, one tap</h3>
                    <div className="atlas-presets-grid">
                      {FAMOUS_ITALIAN_LINES.map((preset) => {
                        const isActive =
                          positionInfo?.eco === preset.eco &&
                          positionInfo.name.toLowerCase().includes(preset.title.split(' ')[0].toLowerCase());
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            className={`atlas-preset-pill ${isActive ? 'active' : ''}`}
                            title={preset.tagline}
                            onClick={() => jumpToVariation(preset)}
                          >
                            {preset.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              )}

              {/* Chapters & Beats Navigator */}
              <section className="panel-card" aria-label="Episode chapters">
                <h2>Episode Chapters</h2>
                <ul className="chapter-list">
                  {lesson.chapters.map((chapter) => {
                    const firstIdx = lesson.beats.findIndex((b) => b.chapterId === chapter.id);
                    const isCurrent = chapter.id === currentBeat.chapterId;
                    return (
                      <li key={chapter.id}>
                        <button
                          type="button"
                          className={`chapter-item-btn ${isCurrent ? 'current' : ''}`}
                          onClick={() => {
                            if (firstIdx >= 0) {
                              if (isPlaying) startBeatPlayback(firstIdx, 0, true);
                              else goToBeatStatic(firstIdx);
                            }
                          }}
                        >
                          <span>
                            <span className="chapter-item-title">
                              {chapter.badge}: {chapter.title}
                            </span>
                            <span className="chapter-item-sub">{chapter.subtitle}</span>
                          </span>
                          <span className="tag-pill">Act {chapter.actNumber}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </aside>
          </div>
        )}
      </main>

      <CatalogDialog
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        onSelectOpening={() => {
          setAppMode('film');
          startBeatPlayback(0, 0, true);
        }}
      />
    </div>
  );
}

export default App;
