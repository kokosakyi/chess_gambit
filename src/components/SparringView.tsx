import React, { useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Award, CheckCircle2, Lightbulb, RotateCcw } from 'lucide-react';
import type { ArrowCue, NotationMode, SparringLine, SquareHighlightCue } from '../types/lesson';
import { BoardStage } from './BoardStage';
import { sfx } from '../engine/sfx';
import { coachMove, coachPosition } from '../engine/coach';
import type { MoveReview } from '../engine/moveReview';
import type { PositionGuide } from '../engine/positionGuide';
import { MoveReviewBody } from './MoveReviewBody';
import { PositionGuideCard } from './PositionGuideCard';
import {
  sparringIntroClipId,
  sparringNudgeClipId,
  sparringPraiseClipId,
} from '../utils/audioClips';

interface SparringViewProps {
  lines: SparringLine[];
  notationMode: NotationMode;
  onSpeak: (text: string, clipId?: string) => void;
  onAnnounce: (msg: string) => void;
  onBackToFilm: () => void;
}

const STORAGE_KEY = 'chess_decoded_sparring_mastered_v1';

function loadMastered(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export const SparringView: React.FC<SparringViewProps> = ({
  lines,
  notationMode,
  onSpeak,
  onAnnounce,
  onBackToFilm,
}) => {
  const [selectedLineId, setSelectedLineId] = useState(lines[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [currentFen, setCurrentFen] = useState(lines[0].steps[0].fen);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [feedback, setFeedback] = useState<{
    tone: 'idea' | 'success' | 'mistake';
    text: string;
  }>({
    tone: 'idea',
    text: lines[0].opponentIntro,
  });
  const [isWaitingReply, setIsWaitingReply] = useState(false);
  const [lineCompleted, setLineCompleted] = useState(false);
  const [masteredIds, setMasteredIds] = useState<string[]>(loadMastered);

  const [review, setReview] = useState<MoveReview | null>(null);
  const [guide, setGuide] = useState<PositionGuide | null>(null);
  // Bumped on every action so that a late answer never lands on the wrong step.
  const coachRequest = useRef(0);

  const activeLine = useMemo(
    () => lines.find((l) => l.id === selectedLineId) ?? lines[0],
    [lines, selectedLineId]
  );

  const activeStep = activeLine.steps[stepIdx];

  const clearCoach = () => {
    coachRequest.current++;
    setReview(null);
    setGuide(null);
  };

  const startLine = (line: SparringLine) => {
    clearCoach();
    setSelectedLineId(line.id);
    setStepIdx(0);
    setCurrentFen(line.steps[0].fen);
    setLastMove(null);
    setHintLevel(0);
    setIsWaitingReply(false);
    setLineCompleted(false);
    setFeedback({ tone: 'idea', text: line.opponentIntro });
    onSpeak(line.opponentIntro, sparringIntroClipId(line.id));
    onAnnounce(`Started sparring line: ${line.title}`);
  };

  const handleUserMove = (from: string, to: string) => {
    if (isWaitingReply || lineCompleted || !activeStep) return;

    const chess = new Chess(currentFen);
    const moveObj = chess.move({ from: from as Square, to: to as Square, promotion: 'q' });
    if (!moveObj) return;

    const uci = `${from}${to}${moveObj.promotion ?? ''}`;
    clearCoach();
    const request = coachRequest.current;
    const accepted = activeStep.acceptedMoves.find((m) => m.uci === uci);

    if (!accepted) {
      sfx.playMistake();
      setFeedback({ tone: 'mistake', text: activeStep.mistakeNudge });
      onSpeak(activeStep.mistakeNudge, sparringNudgeClipId(activeLine.id, activeStep.id));
      onAnnounce(activeStep.mistakeNudge);
      void coachMove(currentFen, uci)
        .then((result) => {
          if (!result || coachRequest.current !== request) return;
          setReview(result);
          onAnnounce(result.spoken);
        })
        .catch(() => undefined);
      return;
    }

    // Play user's accepted move
    if (moveObj.san.includes('+')) sfx.playCheck();
    else if (moveObj.captured) sfx.playCapture();
    else sfx.playMove();

    const afterUserFen = chess.fen();
    setCurrentFen(afterUserFen);
    setLastMove({ from, to });
    setHintLevel(0);

    if (!accepted.opponentReplySan) {
      sfx.playSuccess();
      setLineCompleted(true);
      void coachPosition(afterUserFen)
        .then((result) => {
          if (coachRequest.current === request) setGuide(result);
        })
        .catch(() => undefined);
      setFeedback({ tone: 'success', text: accepted.coachingPraise });
      onSpeak(
        accepted.coachingPraise,
        sparringPraiseClipId(activeLine.id, activeStep.id, accepted.uci)
      );
      onAnnounce(`Line mastered! ${accepted.coachingPraise}`);

      setMasteredIds((prev) => {
        if (prev.includes(activeLine.id)) return prev;
        const next = [...prev, activeLine.id];
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      return;
    }

    setIsWaitingReply(true);
    setFeedback({ tone: 'success', text: accepted.coachingPraise });
    onSpeak(
      accepted.coachingPraise,
      sparringPraiseClipId(activeLine.id, activeStep.id, accepted.uci)
    );

    window.setTimeout(() => {
      const replyChess = new Chess(afterUserFen);
      const replyMove = replyChess.move(accepted.opponentReplySan!);
      if (replyMove) {
        if (replyMove.captured) sfx.playCapture();
        else sfx.playMove();
        setCurrentFen(replyChess.fen());
        setLastMove({ from: replyMove.from, to: replyMove.to });
      }
      const nextStepIdx = stepIdx + 1;
      setStepIdx(nextStepIdx);
      setIsWaitingReply(false);
      const nextMsg =
        accepted.opponentReplyComment ??
        activeLine.steps[nextStepIdx]?.prompt ??
        'Your turn!';
      setFeedback({ tone: 'idea', text: nextMsg });
      onAnnounce(nextMsg);
    }, 650);
  };

  const hintHighlights: SquareHighlightCue[] =
    hintLevel >= 1 && activeStep && !lineCompleted
      ? [{ square: activeStep.hintPieceSquare, variant: 'gold', pulse: true, label: 'Move this' }]
      : [];

  const hintArrows: ArrowCue[] =
    hintLevel >= 2 && activeStep && !lineCompleted
      ? [{ from: activeStep.hintPieceSquare, to: activeStep.hintTargetSquare, variant: 'plan' }]
      : [];

  return (
    <div className="workspace-grid">
      <div className="stage-column">
        <div className="stage-card">
          <div className="stage-header-row">
            <span className="chapter-pill">
              <Award size={15} aria-hidden="true" />
              <span>Guided Mini-Sparring · {activeLine.difficulty}</span>
            </span>
            <span className="eval-chip">
              Step {Math.min(stepIdx + 1, activeLine.steps.length)} of {activeLine.steps.length}
            </span>
          </div>

          <BoardStage
            fen={currentFen}
            interactive={!isWaitingReply && !lineCompleted}
            lastMove={lastMove}
            arrows={hintArrows.length > 0 ? hintArrows : review?.arrows.filter((a) => a.variant === 'threat') ?? []}
            highlights={hintHighlights}
            ghosts={review?.ghosts ?? []}
            lockFullBoard={true}
            callout={
              lineCompleted
                ? { text: 'Line Mastered!', subtext: activeLine.title, tone: 'success' }
                : null
            }
            notationMode={notationMode}
            evalScore={35}
            evalLabel="Guided sparring"
            onUserMove={handleUserMove}
          />

          <div className="controls-row" style={{ marginTop: '0.85rem' }}>
            <div className="controls-group">
              <button
                type="button"
                className="icon-btn"
                disabled={lineCompleted || isWaitingReply}
                onClick={() => setHintLevel((prev) => (prev < 2 ? ((prev + 1) as 1 | 2) : 2))}
              >
                <Lightbulb size={15} aria-hidden="true" />
                <span>
                  {hintLevel === 0 ? 'Hint: Piece' : hintLevel === 1 ? 'Hint: Show Move' : 'Hint Shown'}
                </span>
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => startLine(activeLine)}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Restart Drill</span>
              </button>
            </div>
            <button type="button" className="pill-btn" onClick={onBackToFilm}>
              Back to Explainer Film
            </button>
          </div>
        </div>
      </div>

      <aside className="panel-column" aria-label="Sparring coach and line selector">
        <div
          className={`status-card ${feedback.tone === 'mistake' ? 'mistake' : ''}`}
        >
          <span className="status-badge">
            {lineCompleted
              ? 'Completed'
              : review
                ? review.isWrong
                  ? 'Not Quite'
                  : 'Playable, but Not This Drill'
                : 'Coach Prompt'}
          </span>
          <h2 style={{ fontSize: '1.35rem' }}>
            {lineCompleted ? 'Well Played!' : review?.headline ?? activeStep?.prompt}
          </h2>
          {review && <MoveReviewBody review={review} fenBefore={currentFen} />}
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.93rem' }}>
            {review && <strong>Your task: </strong>}
            {feedback.text}
          </p>
        </div>

        {lineCompleted && guide && (
          <PositionGuideCard guide={guide} title="What to do from here" />
        )}

        <div className="panel-card">
          <h2>Choose Opponent Response</h2>
          <p style={{ margin: '0 0 0.65rem', fontSize: '0.86rem', color: 'var(--muted)' }}>
            Master all {lines.length} Italian Game drills to lock every major reply and trap into muscle memory ({masteredIds.length}/{lines.length} mastered).
          </p>
          <ul className="chapter-list">
            {lines.map((line) => {
              const isCurrent = line.id === activeLine.id;
              const isMastered = masteredIds.includes(line.id);
              return (
                <li key={line.id}>
                  <button
                    type="button"
                    className={`chapter-item-btn ${isCurrent ? 'current' : ''}`}
                    onClick={() => startLine(line)}
                  >
                    <span>
                      <span className="chapter-item-title">{line.title}</span>
                      <span className="chapter-item-sub">{line.description}</span>
                      <span className="tag-row" style={{ marginTop: '0.28rem' }}>
                        <span className="tag-pill">{line.difficulty}</span>
                      </span>
                    </span>
                    {isMastered && (
                      <CheckCircle2
                        size={18}
                        aria-label="Mastered"
                        style={{ color: 'var(--accent)', flexShrink: 0 }}
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </div>
  );
};
