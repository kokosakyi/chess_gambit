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
import type {
  ArrowCue,
  AudioManifest,
  GhostMoveCue,
  MistakeFeedback,
  NotationMode,
  SquareHighlightCue,
} from './types/lesson';
import { buildEstimatedWordTimings, resolveActiveBeatVisuals } from './utils/cueTimeline';
import { NarratorController } from './engine/narrator';
import { sfx } from './engine/sfx';
import { engineService } from './engine/engineService';
import type { EngineAnalysis } from './engine/chessSearch';
import { BoardStage } from './components/BoardStage';
import { TimelineControls } from './components/TimelineControls';
import { CaptionBar } from './components/CaptionBar';
import { SparringView } from './components/SparringView';
import { CatalogDialog } from './components/CatalogDialog';

type AppMode = 'film' | 'sparring';
type ThemeChoice = 'system' | 'light' | 'dark';

interface SandboxState {
  fenStack: string[];
  lastMove: { from: string; to: string } | null;
  analysis: EngineAnalysis | null;
  analyzing: boolean;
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
  const [lockFullBoard, setLockFullBoard] = useState(false);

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
  const [fallbackMistakeText, setFallbackMistakeText] = useState<string | null>(null);
  const [checkpointBoardFen, setCheckpointBoardFen] = useState<string | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);

  // Sandbox "What if?" interrupt state
  const [sandbox, setSandbox] = useState<SandboxState | null>(null);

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
    setMistakeFeedback(null);
    setFallbackMistakeText(null);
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

  // Handle user moves on the board (either Checkpoint or Sandbox Interrupt!)
  const handleBoardMove = useCallback(
    (from: string, to: string) => {
      const baseFen = sandbox
        ? sandbox.fenStack[sandbox.fenStack.length - 1]
        : currentBeat.fen;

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
          setMistakeFeedback(null);
          setFallbackMistakeText(null);
          setHintLevel(0);
          narratorRef.current?.speakOneShot(cp.successVoiceover, speed, voiceMuted);
          setLiveAnnouncement(`Great move! ${cp.successVoiceover}`);
          return;
        }

        // Check curated beginner mistake branches
        sfx.playMistake();
        const curated = cp.commonMistakes[uci];
        if (curated) {
          setMistakeFeedback(curated);
          setFallbackMistakeText(null);
          setCheckpointState('mistake');
          narratorRef.current?.speakOneShot(curated.voiceover, speed, voiceMuted);
          setLiveAnnouncement(`${curated.headline}. ${curated.voiceover}`);
        } else {
          setMistakeFeedback(null);
          setFallbackMistakeText(cp.fallbackMistakeVoiceover);
          setCheckpointState('mistake');
          narratorRef.current?.speakOneShot(cp.fallbackMistakeVoiceover, speed, voiceMuted);
          setLiveAnnouncement(cp.fallbackMistakeVoiceover);
        }
        return;
      }

      // Case 2: Sandbox Interrupt ("What If?") during Watch Mode
      narratorRef.current?.pause();
      setIsPlaying(false);

      if (moveObj.san.includes('+')) sfx.playCheck();
      else if (moveObj.captured) sfx.playCapture();
      else sfx.playMove();

      const nextFen = chess.fen();
      const prevStack = sandbox ? sandbox.fenStack : [currentBeat.fen];
      const nextStack = [...prevStack, nextFen];

      setSandbox({
        fenStack: nextStack,
        lastMove: { from, to },
        analysis: null,
        analyzing: true,
      });

      void engineService.evaluate(nextFen, 3).then((result) => {
        setSandbox((curr) =>
          curr && curr.fenStack[curr.fenStack.length - 1] === nextFen
            ? { ...curr, analysis: result, analyzing: false }
            : curr
        );
        setLiveAnnouncement(`What if analysis: ${result.beginnerLabel}. ${result.explanation}`);
      });
    },
    [checkpointState, currentBeat.checkpoint, currentBeat.fen, sandbox, speed, voiceMuted]
  );

  // Derive board visuals depending on active mode (Sandbox vs Mistake vs Timeline)
  const displayFen = sandbox
    ? sandbox.fenStack[sandbox.fenStack.length - 1]
    : checkpointBoardFen ?? currentBeat.fen;

  const displayLastMove = sandbox
    ? sandbox.lastMove
    : currentBeat.moveFrom && currentBeat.moveTo
      ? { from: currentBeat.moveFrom, to: currentBeat.moveTo }
      : null;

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
  } else if (checkpointState === 'mistake' && mistakeFeedback) {
    displayArrows = mistakeFeedback.refutationArrows ?? [];
    displayGhosts = mistakeFeedback.ghostMoves ?? [];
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
            onSpeak={(text) => narratorRef.current?.speakOneShot(text, speed, voiceMuted)}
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
                  lockFullBoard={lockFullBoard}
                  callout={sandbox ? null : activeVisuals.callout}
                  notationMode={notationMode}
                  evalScore={displayEvalScore}
                  evalLabel={displayEvalLabel}
                  onUserMove={handleBoardMove}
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
                <section className="status-card sandbox" aria-label="What if exploration mode">
                  <span className="status-badge">
                    <Compass size={14} aria-hidden="true" />
                    <span>Exploring “What If?” Sandbox</span>
                  </span>
                  <h2>{sandbox.analyzing ? 'Checking tactics…' : sandbox.analysis?.beginnerLabel}</h2>
                  <p style={{ margin: '0.25rem 0 0.75rem', fontSize: '0.92rem' }}>
                    {sandbox.analyzing
                      ? 'Evaluating opponent replies and hanging pieces…'
                      : sandbox.analysis?.explanation}
                  </p>
                  <div className="controls-group">
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => {
                        setSandbox(null);
                        startBeatPlayback(beatIndex, beatProgress >= 0.98 ? 0 : beatProgress, false);
                      }}
                    >
                      Resume Lesson
                    </button>
                    {sandbox.fenStack.length > 2 && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => {
                          const nextStack = sandbox.fenStack.slice(0, -1);
                          const prevFen = nextStack[nextStack.length - 1];
                          setSandbox({
                            fenStack: nextStack,
                            lastMove: null,
                            analysis: null,
                            analyzing: true,
                          });
                          void engineService.evaluate(prevFen, 3).then((res) => {
                            setSandbox((curr) =>
                              curr ? { ...curr, analysis: res, analyzing: false } : null
                            );
                          });
                        }}
                      >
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
                          ? 'Not Quite — Try Again'
                          : 'Your Turn'}
                    </span>
                  </span>

                  <h2>
                    {checkpointState === 'mistake' && mistakeFeedback
                      ? mistakeFeedback.headline
                      : currentBeat.checkpoint.prompt}
                  </h2>

                  {checkpointState === 'mistake' && (
                    <p style={{ margin: '0.25rem 0 0.7rem', fontSize: '0.92rem' }}>
                      {mistakeFeedback ? mistakeFeedback.voiceover : fallbackMistakeText}
                    </p>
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
                            setMistakeFeedback(null);
                            setFallbackMistakeText(null);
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
