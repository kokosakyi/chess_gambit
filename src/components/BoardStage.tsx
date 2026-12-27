import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Compass as CompassIcon, Eye, EyeOff, RotateCw, Square as SquareIcon } from 'lucide-react';
import type {
  ArrowCue,
  CameraFocus,
  GhostMoveCue,
  KineticCallout,
  NotationMode,
  PieceCode,
  SquareHighlightCue,
  SuggestedMove,
} from '../types/lesson';
import { ChessPieceSvg } from './ChessPieces';
import { ChessScene3D, type ProjectedAnchor } from './three/ChessScene3D';

interface BoardStageProps {
  fen: string;
  interactive: boolean;
  lastMove?: { from: string; to: string } | null;
  arrows: ArrowCue[];
  highlights: SquareHighlightCue[];
  ghosts: GhostMoveCue[];
  camera?: CameraFocus;
  lockFullBoard: boolean;
  callout?: KineticCallout | null;
  notationMode: NotationMode;
  evalScore: number;
  evalLabel: string;
  onUserMove: (from: string, to: string) => void;
  /** Optional Opening Atlas-style next-move road suggestions. */
  suggestions?: SuggestedMove[];
  hoveredSuggestionUci?: string | null;
  onHoverSuggestion?: (uci: string | null) => void;
  onPlaySuggestion?: (move: SuggestedMove) => void;
  showSuggestions?: boolean;
  onToggleSuggestions?: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const LABEL_OPACITY_STORAGE_KEY = 'chess_decoded_label_opacity_v1';
const DEFAULT_LABEL_OPACITY = 0.75;

const LABEL_SCALE_STORAGE_KEY = 'chess_decoded_label_scale_v1';
const DEFAULT_LABEL_SCALE = 0.75;

function loadLabelOpacity(): number {
  try {
    const raw = localStorage.getItem(LABEL_OPACITY_STORAGE_KEY);
    if (raw === null) return DEFAULT_LABEL_OPACITY;
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_LABEL_OPACITY;
    return Math.min(1, Math.max(0.15, parsed));
  } catch {
    return DEFAULT_LABEL_OPACITY;
  }
}

function loadLabelScale(): number {
  try {
    const raw = localStorage.getItem(LABEL_SCALE_STORAGE_KEY);
    if (raw === null) return DEFAULT_LABEL_SCALE;
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_LABEL_SCALE;
    return Math.min(1.3, Math.max(0.6, parsed));
  } catch {
    return DEFAULT_LABEL_SCALE;
  }
}

function squareToCoords(square: string): { x: number; y: number } {
  const fileIdx = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankIdx = RANKS.indexOf(square[1] as (typeof RANKS)[number]);
  return {
    x: fileIdx * 100 + 50,
    y: rankIdx * 100 + 50,
  };
}

function isKnightHop(dx: number, dy: number): boolean {
  const ax = Math.round(Math.abs(dx) / 100);
  const ay = Math.round(Math.abs(dy) / 100);
  return (ax === 1 && ay === 2) || (ax === 2 && ay === 1);
}

const ARROW_COLORS: Record<ArrowCue['variant'], string> = {
  plan: '#10b981',
  threat: '#f43f5e',
  idea: '#f59e0b',
  engine: '#8b5cf6',
};

/**
 * Simple 2D pill de-overlapping nudger so adjacent floating callouts stay legible
 * without triggering React re-renders.
 */
function positionProjectedPills(
  anchors: ProjectedAnchor[],
  pillRefs: Map<string, HTMLElement>,
  containerWidth: number,
  containerHeight: number
): void {
  const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
  // Place primary pill first so secondary pills nudge around it
  const ordered = [...anchors].sort((a, b) => {
    const elA = pillRefs.get(a.id);
    const elB = pillRefs.get(b.id);
    const priA = elA?.dataset.primary === 'true' ? 0 : 1;
    const priB = elB?.dataset.primary === 'true' ? 0 : 1;
    if (priA !== priB) return priA - priB;
    return a.y - b.y;
  });

  for (const anchor of ordered) {
    const el = pillRefs.get(anchor.id);
    if (!el) continue;

    if (!anchor.visible) {
      if (el.dataset.visible !== 'false') el.dataset.visible = 'false';
      el.style.pointerEvents = 'none';
      continue;
    }

    const w = el.offsetWidth || 110;
    const h = el.offsetHeight || 26;
    const minX = w * 0.5 + 8;
    const maxX = Math.max(minX, containerWidth - w * 0.5 - 8);
    let x = Math.min(maxX, Math.max(minX, anchor.x));
    let y = Math.min(containerHeight - 60, Math.max(h + 10, anchor.y));

    for (let attempt = 0; attempt < 5; attempt++) {
      let collided = false;
      for (const box of placed) {
        const overlapX = Math.abs(x - box.x) < (w + box.w) * 0.5 + 4;
        const overlapY = Math.abs(y - box.y) < (h + box.h) * 0.5 + 4;
        if (overlapX && overlapY) {
          y = box.y - box.h - 6;
          if (y < h + 10) {
            y = box.y + h + 6;
          }
          collided = true;
        }
      }
      if (!collided) break;
    }

    y = Math.min(containerHeight - 60, Math.max(h + 10, y));
    placed.push({ x, y, w, h });
    if (el.dataset.visible !== 'true') el.dataset.visible = 'true';
    el.style.pointerEvents = el.dataset.interactive === 'true' ? 'auto' : 'none';
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
}

export const BoardStage: React.FC<BoardStageProps> = ({
  fen,
  interactive,
  lastMove,
  arrows,
  highlights,
  ghosts,
  camera,
  lockFullBoard,
  callout,
  notationMode,
  evalScore,
  evalLabel,
  onUserMove,
  suggestions = [],
  hoveredSuggestionUci = null,
  onHoverSuggestion,
  onPlaySuggestion,
  showSuggestions = true,
  onToggleSuggestions,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ChessScene3D | null>(null);
  const compassDialRef = useRef<SVGGElement | null>(null);
  const pillRefs = useRef<Map<string, HTMLElement>>(new Map());
  const onUserMoveRef = useRef(onUserMove);
  onUserMoveRef.current = onUserMove;

  const [webglFailed, setWebglFailed] = useState(false);
  // Square of the piece in hand on the 3D board; other pieces' road labels step aside.
  const [pickedSq, setPickedSq] = useState<string | null>(null);
  const [viewPreset, setViewPreset] = useState<'angled' | 'top'>('angled');
  const [flipped, setFlipped] = useState(false);
  const opacitySliderId = useId();
  const [labelOpacity, setLabelOpacity] = useState<number>(loadLabelOpacity);
  const opacityPct = Math.round(labelOpacity * 100);

  const scaleSliderId = useId();
  const [labelScale, setLabelScale] = useState<number>(loadLabelScale);
  const scalePct = Math.round(labelScale * 100);

  const handleLabelOpacityChange = (nextPct: number) => {
    const clampedPct = Math.min(100, Math.max(15, Math.round(nextPct)));
    const next = clampedPct / 100;
    setLabelOpacity(next);
    try {
      localStorage.setItem(LABEL_OPACITY_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleLabelScaleChange = (nextPct: number) => {
    const clampedPct = Math.min(130, Math.max(60, Math.round(nextPct)));
    const next = clampedPct / 100;
    setLabelScale(next);
    try {
      localStorage.setItem(LABEL_SCALE_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  // Fallback 2D board state (used only when WebGL is unavailable)
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    from: string;
    piece: PieceCode;
    startX: number;
    startY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  // The browser fires a click on the source square after a drag; ignore that one.
  const suppressClickRef = useRef(false);

  const registerPillRef = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) pillRefs.current.set(id, el);
      else pillRefs.current.delete(id);
    },
    []
  );

  // Initialize Three.js 3D scene once on mount
  useEffect(() => {
    if (webglFailed) return;
    const host = canvasHostRef.current;
    if (!host) return;

    let instance: ChessScene3D | null = null;
    try {
      instance = new ChessScene3D(host, {
        onUserMove: (from, to) => onUserMoveRef.current(from, to),
        onSelectionChange: setPickedSq,
        onCompassAngle: (azimuthRad) => {
          if (compassDialRef.current) {
            const deg = (azimuthRad * 180) / Math.PI;
            compassDialRef.current.style.transform = `rotate(${deg.toFixed(1)}deg)`;
          }
        },
        onProjectAnchors: (anchors) => {
          const vp = viewportRef.current;
          if (!vp) return;
          positionProjectedPills(anchors, pillRefs.current, vp.clientWidth, vp.clientHeight);
        },
      });
      sceneRef.current = instance;
    } catch {
      setWebglFailed(true);
    }

    return () => {
      instance?.dispose();
      sceneRef.current = null;
    };
  }, [webglFailed]);

  // Synchronize React state into the Three.js scene
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.setState({
      fen,
      interactive,
      lastMove,
      arrows,
      highlights,
      ghosts,
      suggestions,
      hoveredSuggestionUci,
      camera,
      lockFullBoard,
      notationMode,
    });
  }, [
    fen,
    interactive,
    lastMove,
    arrows,
    highlights,
    ghosts,
    suggestions,
    hoveredSuggestionUci,
    camera,
    lockFullBoard,
    notationMode,
  ]);

  const handleToggleView = () => {
    const next = viewPreset === 'angled' ? 'top' : 'angled';
    setViewPreset(next);
    sceneRef.current?.setViewPreset(next);
  };

  const handleToggleFlip = () => {
    const next = !flipped;
    setFlipped(next);
    sceneRef.current?.setFlipped(next);
  };

  const handleResetCompass = () => {
    setViewPreset('angled');
    setFlipped(false);
    sceneRef.current?.setFlipped(false);
    sceneRef.current?.resetCamera();
  };

  // Deduplicate highlight badges so they don't overlap a suggestion pill on the same square
  const occupiedSuggestionTargets = useMemo(
    () => new Set(suggestions.map((s) => s.to)),
    [suggestions]
  );

  // Convert centipawns into 8%..92% momentum bar fill for White
  const clampedCp = Math.max(-500, Math.min(500, evalScore));
  const whitePct = Math.round(50 + (clampedCp / 500) * 42);

  // --- 2D Fallback helpers (only rendered if WebGL is unavailable) ---
  const chess = useMemo(() => new Chess(fen), [fen]);
  const boardMatrix = useMemo(() => chess.board(), [chess]);

  const legalTargets = useMemo(() => {
    const origin = dragState?.from ?? selectedSq;
    if (!origin || !interactive || !webglFailed) return new Map<string, boolean>();
    const moves = chess.moves({ square: origin as Square, verbose: true });
    const map = new Map<string, boolean>();
    for (const m of moves) map.set(m.to, Boolean(m.captured));
    return map;
  }, [chess, dragState?.from, selectedSq, interactive, webglFailed]);

  const highlightMap = useMemo(() => {
    const map = new Map<string, SquareHighlightCue>();
    for (const hl of highlights) map.set(hl.square, hl);
    return map;
  }, [highlights]);

  const spotlightSet = useMemo(() => {
    if (!camera?.spotlightSquares || camera.spotlightSquares.length === 0) return null;
    return new Set(camera.spotlightSquares);
  }, [camera]);

  const getPieceAt = (sq: string): PieceCode | null => {
    const fileIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
    const rankIdx = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
    const cell = boardMatrix[rankIdx]?.[fileIdx];
    if (!cell) return null;
    return `${cell.color}${cell.type.toUpperCase()}` as PieceCode;
  };

  const clientPointToSquare = (clientX: number, clientY: number): string | null => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return null;
    }
    const fileIdx = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
    const rankIdx = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
    return `${FILES[fileIdx]}${RANKS[rankIdx]}`;
  };

  const trySubmitMove = (from: string, to: string) => {
    if (from === to) return;
    const legal = chess.moves({ square: from as Square, verbose: true }).some((m) => m.to === to);
    if (legal) {
      setSelectedSq(null);
      onUserMove(from, to);
    }
  };

  const handleSquareClick = (sq: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (!interactive) return;
    if (selectedSq) {
      if (selectedSq === sq) {
        setSelectedSq(null);
        return;
      }
      if (legalTargets.has(sq)) {
        trySubmitMove(selectedSq, sq);
        return;
      }
    }
    const piece = getPieceAt(sq);
    if (piece && piece.startsWith(chess.turn())) {
      setSelectedSq(sq);
    } else {
      setSelectedSq(null);
    }
  };

  const handlePointerDown = (e: React.PointerEvent, sq: string) => {
    suppressClickRef.current = false;
    if (!interactive || e.button !== 0) return;
    const piece = getPieceAt(sq);
    if (!piece || !piece.startsWith(chess.turn())) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragState({
      from: sq,
      piece,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const moved =
      dragState.moved ||
      Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 6;
    setDragState((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY, moved } : null));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragState) return;
    const targetSq = clientPointToSquare(e.clientX, e.clientY);
    if (dragState.moved) {
      suppressClickRef.current = true;
      setSelectedSq(null);
      if (targetSq) trySubmitMove(dragState.from, targetSq);
    }
    setDragState(null);
  };

  const cameraClass = lockFullBoard || !camera ? 'cam-full' : `cam-${camera.quadrant}`;

  return (
    <div className="board-theater">
      <div
        className="momentum-bar-track"
        role="img"
        aria-label={`Position momentum: ${evalLabel}`}
        title={evalLabel}
      >
        <div className="momentum-bar-fill" style={{ height: `${whitePct}%` }} />
      </div>

      <div
        ref={viewportRef}
        className={`board-viewport ${webglFailed ? '' : 'board-3d-viewport'}`}
        style={
          {
            '--pill-opacity': labelOpacity,
            '--pill-scale': labelScale,
          } as React.CSSProperties
        }
      >
        {callout && (
          <div className={`kinetic-callout tone-${callout.tone}`} role="status">
            <strong>{callout.text}</strong>
            {callout.subtext && <span>{callout.subtext}</span>}
          </div>
        )}

        {!webglFailed ? (
          <>
            <div ref={canvasHostRef} className="board-3d-canvas-host" />

            {/* Floating 3D-Projected Annotation & Road Suggestion Pills */}
            <div className="board-pill-layer" aria-label="Board move suggestions and annotations">
              {suggestions.map((move) => {
                const isPrimary = Boolean(move.isPrimary);
                const isHovered = hoveredSuggestionUci === move.uci;
                const isMuted = pickedSq !== null && pickedSq !== move.from;
                return (
                  <button
                    key={`road:${move.uci}`}
                    ref={registerPillRef(`road:${move.uci}`)}
                    type="button"
                    data-primary={isPrimary ? 'true' : 'false'}
                    data-interactive={isMuted ? 'false' : 'true'}
                    data-visible="false"
                    className={`board-road-pill ${isPrimary ? 'primary' : 'secondary'} ${isHovered ? 'hovered' : ''} ${isMuted ? 'muted' : ''}`}
                    onMouseEnter={() => onHoverSuggestion?.(move.uci)}
                    onMouseLeave={() => onHoverSuggestion?.(null)}
                    onFocus={() => onHoverSuggestion?.(move.uci)}
                    onBlur={() => onHoverSuggestion?.(null)}
                    onClick={() => (onPlaySuggestion ? onPlaySuggestion(move) : onUserMove(move.from, move.to))}
                  >
                    <strong className="road-pill-san">{move.san}</strong>
                    <span className="road-pill-label">{move.label}</span>
                  </button>
                );
              })}

              {highlights
                .filter((hl) => hl.label && !occupiedSuggestionTargets.has(hl.square))
                .map((hl) => (
                  <div
                    key={`hl:${hl.square}`}
                    ref={registerPillRef(`hl:${hl.square}`)}
                    data-primary="false"
                    data-interactive="false"
                    data-visible="false"
                    className={`board-badge-pill variant-${hl.variant}`}
                  >
                    {hl.label}
                  </div>
                ))}

              {ghosts.map((ghost, idx) =>
                ghost.label ? (
                  <div
                    key={`ghost:${ghost.id ?? idx}`}
                    ref={registerPillRef(`ghost:${ghost.id ?? idx}`)}
                    data-primary="false"
                    data-interactive="false"
                    data-visible="false"
                    className="board-badge-pill variant-gold"
                  >
                    {ghost.label}
                  </div>
                ) : null
              )}
            </div>

            {/* Opening Atlas Floating Compass (live azimuth + click to reset view) */}
            <button
              type="button"
              className="board-compass"
              onClick={handleResetCompass}
              title="Reset 3D camera view"
              aria-label="Reset 3D camera view"
            >
              <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
                <circle cx="32" cy="32" r="30" fill="#f5efe2" stroke="#5b3a24" strokeWidth="1.5" />
                <g ref={compassDialRef} style={{ transformOrigin: '32px 32px' }}>
                  <text x="32" y="13" textAnchor="middle" fontSize="10" fontStyle="italic" fontFamily="Georgia, serif" fill="#3a2618">
                    8
                  </text>
                  <text x="32" y="57" textAnchor="middle" fontSize="10" fontStyle="italic" fontFamily="Georgia, serif" fill="#3a2618">
                    1
                  </text>
                  <text x="10" y="35.5" textAnchor="middle" fontSize="10" fontStyle="italic" fontFamily="Georgia, serif" fill="#3a2618">
                    a
                  </text>
                  <text x="54" y="35.5" textAnchor="middle" fontSize="10" fontStyle="italic" fontFamily="Georgia, serif" fill="#3a2618">
                    h
                  </text>
                  <polygon points="32,16 36.5,32 27.5,32" fill="#2e2118" />
                  <polygon points="32,48 36.5,32 27.5,32" fill="#d9cbb3" />
                  <circle cx="32" cy="32" r="2.2" fill="#f5efe2" stroke="#2e2118" strokeWidth="1" />
                </g>
              </svg>
            </button>

            {/* Bottom Floating 3D Controls Bar */}
            <div className="board-3d-controls">
              <span className="board-3d-hint">
                Drag or tap a piece to move it · Drag the board to turn · Scroll to zoom
              </span>
              <div className="board-3d-btn-group">
                <div className="board-3d-opacity-control">
                  <label htmlFor={scaleSliderId} className="board-3d-opacity-label">
                    Size
                  </label>
                  <input
                    id={scaleSliderId}
                    type="range"
                    min={60}
                    max={130}
                    step={5}
                    value={scalePct}
                    aria-label="Move label size"
                    aria-valuetext={`${scalePct}%`}
                    className="board-3d-opacity-range"
                    style={
                      { '--progress': `${Math.round(((scalePct - 60) / 70) * 100)}%` } as React.CSSProperties
                    }
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) => handleLabelScaleChange(Number(e.target.value))}
                  />
                  <span className="board-3d-opacity-value" aria-hidden="true">
                    {scalePct}%
                  </span>
                </div>

                <div className="board-3d-opacity-control">
                  <label htmlFor={opacitySliderId} className="board-3d-opacity-label">
                    Opacity
                  </label>
                  <input
                    id={opacitySliderId}
                    type="range"
                    min={15}
                    max={100}
                    step={5}
                    value={opacityPct}
                    aria-label="Move label opacity"
                    aria-valuetext={`${opacityPct}%`}
                    className="board-3d-opacity-range"
                    style={
                      { '--progress': `${Math.round(((opacityPct - 15) / 85) * 100)}%` } as React.CSSProperties
                    }
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) => handleLabelOpacityChange(Number(e.target.value))}
                  />
                  <span className="board-3d-opacity-value" aria-hidden="true">
                    {opacityPct}%
                  </span>
                </div>

                <button
                  type="button"
                  className="board-3d-pill-btn"
                  onClick={handleToggleView}
                  aria-pressed={viewPreset === 'top'}
                >
                  {viewPreset === 'top' ? (
                    <CompassIcon size={13} aria-hidden="true" />
                  ) : (
                    <SquareIcon size={13} aria-hidden="true" />
                  )}
                  <span>{viewPreset === 'top' ? '3D View' : 'Top View'}</span>
                </button>

                <button
                  type="button"
                  className="board-3d-pill-btn"
                  onClick={handleToggleFlip}
                  aria-pressed={flipped}
                >
                  <RotateCw size={13} aria-hidden="true" />
                  <span>Flip</span>
                </button>

                {onToggleSuggestions && (
                  <button
                    type="button"
                    className="board-3d-pill-btn"
                    onClick={onToggleSuggestions}
                    aria-pressed={showSuggestions}
                  >
                    {showSuggestions ? (
                      <Eye size={13} aria-hidden="true" />
                    ) : (
                      <EyeOff size={13} aria-hidden="true" />
                    )}
                    <span>{showSuggestions ? 'Roads On' : 'Roads Off'}</span>
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          /* Graceful 2D Fallback when WebGL is unavailable */
          <div className={`board-camera ${cameraClass}`}>
            <div
              ref={boardRef}
              className="board-grid"
              role="grid"
              aria-label="Interactive chessboard"
            >
              {RANKS.map((rank, rIdx) =>
                FILES.map((file, fIdx) => {
                  const sq = `${file}${rank}`;
                  const isDark = (rIdx + fIdx) % 2 === 1;
                  const piece = getPieceAt(sq);
                  const isDraggingSource = dragState?.moved && dragState.from === sq;
                  const hl = highlightMap.get(sq);
                  const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
                  const isSelected = selectedSq === sq;
                  const isTarget = legalTargets.has(sq);
                  const isCaptureTarget = legalTargets.get(sq) === true;
                  const isDimmed = spotlightSet !== null && !spotlightSet.has(sq);

                  const classNames = [
                    'square-btn',
                    isDark ? 'dark' : '',
                    isLastMove ? 'last-move' : '',
                    isSelected ? 'selected' : '',
                    hl ? `hl-${hl.variant}` : '',
                    hl?.pulse ? 'hl-pulse' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <button
                      key={sq}
                      type="button"
                      className={classNames}
                      aria-label={`${sq}${piece ? ` ${piece}` : ''}${hl?.label ? `, ${hl.label}` : ''}`}
                      onClick={() => handleSquareClick(sq)}
                      onPointerDown={(e) => handlePointerDown(e, sq)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={() => setDragState(null)}
                    >
                      {notationMode !== 'off' && fIdx === 0 && (
                        <span className="coord-rank" aria-hidden="true">
                          {rank}
                        </span>
                      )}
                      {notationMode !== 'off' && rIdx === 7 && (
                        <span className="coord-file" aria-hidden="true">
                          {file}
                        </span>
                      )}
                      {isDimmed && <span className="spotlight-dim" aria-hidden="true" />}
                      {isTarget && !isCaptureTarget && (
                        <span className="legal-dot" aria-hidden="true" />
                      )}
                      {isTarget && isCaptureTarget && (
                        <span className="legal-capture-ring" aria-hidden="true" />
                      )}
                      {piece && !isDraggingSource && (
                        <span className="piece-wrap">
                          <ChessPieceSvg piece={piece} />
                        </span>
                      )}
                      {hl?.label && (
                        <span className="square-badge-label" aria-hidden="true">
                          {hl.label}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <svg className="board-svg-overlay" viewBox="0 0 800 800" aria-hidden="true">
              <defs>
                {Object.entries(ARROW_COLORS).map(([variant, color]) => (
                  <marker
                    key={variant}
                    id={`arrowhead-${variant}`}
                    markerWidth="4.5"
                    markerHeight="4.5"
                    refX="2.8"
                    refY="2.25"
                    orient="auto"
                  >
                    <polygon points="0 0.3, 4.2 2.25, 0 4.2" fill={color} />
                  </marker>
                ))}
              </defs>
              {arrows.map((arrow, idx) => {
                const p1 = squareToCoords(arrow.from);
                const p2 = squareToCoords(arrow.to);
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const len = Math.hypot(dx, dy) || 1;
                const trim = 22;
                const endX = p2.x - (dx / len) * trim;
                const endY = p2.y - (dy / len) * trim;
                const color = ARROW_COLORS[arrow.variant];
                if (isKnightHop(dx, dy)) {
                  const midX = Math.abs(dx) > Math.abs(dy) ? p2.x : p1.x;
                  const midY = Math.abs(dx) > Math.abs(dy) ? p1.y : p2.y;
                  return (
                    <path
                      key={arrow.id ?? `${arrow.from}-${arrow.to}-${idx}`}
                      d={`M ${p1.x} ${p1.y} L ${midX} ${midY} L ${endX} ${endY}`}
                      fill="none"
                      stroke={color}
                      strokeWidth="13"
                      strokeOpacity="0.88"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      markerEnd={`url(#arrowhead-${arrow.variant})`}
                      className="arrow-draw"
                    />
                  );
                }
                return (
                  <line
                    key={arrow.id ?? `${arrow.from}-${arrow.to}-${idx}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={endX}
                    y2={endY}
                    stroke={color}
                    strokeWidth="13"
                    strokeOpacity="0.88"
                    strokeLinecap="round"
                    markerEnd={`url(#arrowhead-${arrow.variant})`}
                    className="arrow-draw"
                  />
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {webglFailed && dragState?.moved && (
        <div
          className="drag-ghost"
          style={{ left: `${dragState.x}px`, top: `${dragState.y}px` }}
        >
          <ChessPieceSvg piece={dragState.piece} />
        </div>
      )}
    </div>
  );
};
