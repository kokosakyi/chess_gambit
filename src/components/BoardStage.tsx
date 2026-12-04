import React, { useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import type {
  ArrowCue,
  CameraFocus,
  GhostMoveCue,
  KineticCallout,
  NotationMode,
  PieceCode,
  SquareHighlightCue,
} from '../types/lesson';
import { ChessPieceSvg } from './ChessPieces';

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
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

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
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    from: string;
    piece: PieceCode;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const boardMatrix = useMemo(() => chess.board(), [chess]);

  const legalTargets = useMemo(() => {
    const origin = dragState?.from ?? selectedSq;
    if (!origin || !interactive) return new Map<string, boolean>();
    const moves = chess.moves({ square: origin as Square, verbose: true });
    const map = new Map<string, boolean>();
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [chess, dragState?.from, selectedSq, interactive]);

  const highlightMap = useMemo(() => {
    const map = new Map<string, SquareHighlightCue>();
    for (const hl of highlights) {
      map.set(hl.square, hl);
    }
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
    if (!interactive || e.button !== 0) return;
    const piece = getPieceAt(sq);
    if (!piece || !piece.startsWith(chess.turn())) return;

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragState({
      from: sq,
      piece,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const moved =
      dragState.moved ||
      Math.hypot(e.clientX - dragState.x, e.clientY - dragState.y) > 6;
    setDragState((prev) =>
      prev ? { ...prev, x: e.clientX, y: e.clientY, moved } : null
    );
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragState) return;
    const targetSq = clientPointToSquare(e.clientX, e.clientY);
    if (dragState.moved && targetSq && targetSq !== dragState.from) {
      trySubmitMove(dragState.from, targetSq);
    }
    setDragState(null);
  };

  // Convert centipawns into 10%..90% momentum bar fill for White
  const clampedCp = Math.max(-500, Math.min(500, evalScore));
  const whitePct = Math.round(50 + (clampedCp / 500) * 42);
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

      <div className="board-viewport">
        {callout && (
          <div className={`kinetic-callout tone-${callout.tone}`} role="status">
            <strong>{callout.text}</strong>
            {callout.subtext && <span>{callout.subtext}</span>}
          </div>
        )}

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

          {/* Ghost Piece Layer */}
          {ghosts.map((ghost, idx) => {
            const fileIdx = FILES.indexOf(ghost.to[0] as (typeof FILES)[number]);
            const rankIdx = RANKS.indexOf(ghost.to[1] as (typeof RANKS)[number]);
            if (fileIdx < 0 || rankIdx < 0) return null;
            return (
              <div
                key={ghost.id ?? `${ghost.from}-${ghost.to}-${idx}`}
                style={{
                  position: 'absolute',
                  left: `${fileIdx * 12.5}%`,
                  top: `${rankIdx * 12.5}%`,
                  width: '12.5%',
                  height: '12.5%',
                  display: 'grid',
                  placeItems: 'center',
                  pointerEvents: 'none',
                  zIndex: 6,
                }}
              >
                <span className="piece-wrap ghost">
                  <ChessPieceSvg piece={ghost.piece} />
                </span>
                {ghost.label && (
                  <span className="square-badge-label" style={{ bottom: '-4px' }}>
                    {ghost.label}
                  </span>
                )}
              </div>
            );
          })}

          {/* Motion Graphics SVG Layer: Arrows & Ghost Paths */}
          <svg
            className="board-svg-overlay"
            viewBox="0 0 800 800"
            aria-hidden="true"
          >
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

            {ghosts.map((ghost, idx) => {
              const p1 = squareToCoords(ghost.from);
              const p2 = squareToCoords(ghost.to);
              return (
                <line
                  key={`ghost-line-${idx}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#fbbf24"
                  strokeWidth="8"
                  strokeDasharray="14 10"
                  strokeOpacity="0.72"
                  strokeLinecap="round"
                />
              );
            })}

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
                const d = `M ${p1.x} ${p1.y} L ${midX} ${midY} L ${endX} ${endY}`;
                return (
                  <path
                    key={arrow.id ?? `${arrow.from}-${arrow.to}-${idx}`}
                    d={d}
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
      </div>

      {dragState?.moved && (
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
