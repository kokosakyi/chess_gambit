# Chess Decoded: Openings — Design & Technical Architecture Blueprint

> **Vision:** Bring the narrative pacing, visual clarity, and high-retention storytelling of modern chess YouTube explainers (*Chess Decoded*) into an interactive, voiceover-driven learning app for early-beginner players (400–900 ELO).

---

## 1. Core Product Concept: Playable Explainer Films

Instead of recording static MP4 videos with disconnected multiple-choice quizzes bolted on, every lesson in **Chess Decoded: Openings** is a **deterministic, timeline-driven playable board synced to voiceover narration**:

* **Lean-Back Watch Mode:** Auto-plays moves, draws animated tactical arrows, pulses target squares, renders semi-transparent ghost variations, spotlights key quadrants, plays tactile wooden piece clicks, and highlights live captions word-by-word.
* **Lean-In Checkpoint Mode ("Your Turn"):** Automatically pauses at pivotal teaching beats. Beginners play the move directly on the live board:
  * **Correct Move:** Ascending chime, praise voiceover, and immediate film continuation.
  * **Curated Mistake Branch:** Recognizes the top 3–4 tempting beginner blunders (e.g., `2.Qh5` Scholar's Mate rush or `3.Bb5` Ruy Lopez mix-up), explains *why* in plain English with ghost refutation arrows, and snaps back gently for a retry.
  * **Progressive Hints:** Hint 1 pulses the piece to move; Hint 2 draws the guide arrow to the destination square.
* **Anytime Sandbox Interrupt ("What If?"):** At any second during Watch Mode, dragging or clicking any legal move pauses the film, drops into an exploration branch backed by a fast client-side tactical Web Worker engine, shows the momentum swing + best refutation arrow in plain English, and lets the user return to the exact timestamp in one click (**Resume Lesson**).

---

## 2. Audience & Pedagogy (400–900 ELO)

Early beginners know how pieces move, but routinely lose pawns or get mated in the first 5–8 moves because opening study feels like memorizing meaningless coordinates.

### Pedagogical Rules
1. **Lead with the Payoff:** Never start at `1.e4` in silence. Open with a 15-second hook showing the signature threat or trap (`c4–f7` laser beam), then rewind to move 1 to build it.
2. **Ideas First, Notation Optional:** Voiceover uses natural spatial language (*"Bring your bishop out to stare down Black's weakest pawn"*). Algebraic notation (`3.Bc4`) can be toggled between **Subtle** (badge only), **Full** (move list + square coords), or **Off**.
3. **4-Act Episode Structure (Repeatable across every opening):**
   * **Act 1 — The Hook (15–20s):** Why this opening exists and the visual pattern it creates.
   * **Act 2 — The Golden Setup (60–90s):** First 3–4 moves taught through center control, rapid development, and king safety—with 2 interactive checkpoints.
   * **Act 3 — The "Watch Out!" Beat (45–60s):** Most common opponent replies, tempting beginner blunders (via ghost pieces), and the signature pawn break (`c3–d4`).
   * **Act 4 — Guided Mini-Sparring (60–90s):** Live 5–6 move interactive sparring against 3 common beginner responses with instant voiceover/visual coaching nudges.

---

## 3. Visual Language & Motion Grammar (Modern Editorial 2D)

The visual aesthetic pairs warm editorial typography (*Instrument Serif* + *Plus Jakarta Sans*) with a high-contrast 2D board and a crisp SVG motion-graphics layer (`viewBox="0 0 800 800"`):

| Cue Type | Color / Style | Semantic Meaning | Motion Behavior |
| :--- | :--- | :--- | :--- |
| **Plan Arrow** | Emerald / Teal (`#0f9d76`) | Recommended move or strategic plan | Smooth `stroke-dashoffset` draw-in synced to voiceover |
| **Threat Arrow** | Crimson (`#e11d48`) | Opponent threat, trap, or refutation | Snappy draw-in + optional target pulse |
| **Idea / Laser Arrow** | Amber Gold (`#d97706`) | Long-range diagonal/file pressure (`c4→f7`) | Steady gold beam with endpoint halo |
| **Engine Arrow** | Violet (`#7c3aed`) | Live "What if?" sandbox refutation | Appears after worker analysis completes |
| **Ghost Pieces** | 50–60% opacity + dashed origin ring | Hypothetical 1–2 move *"What if?"* lines | Fades in when narrated without mutating the real board |
| **Spotlight Mask** | Soft translucent vignette (`rgba(15, 23, 42, 0.42)`) | Isolates a tactical motif or diagonal | Leaves `spotlightSquares` illuminated |
| **Quadrant Zoom** | CSS `scale(1.18)` + `translate(...)` | Focuses on kingside/center during key beats | Compositor-only transform; disabled under `prefers-reduced-motion` or user Lock Board toggle |
| **Kinetic Callout** | Floating pill badge (`IDEA`, `TRAP!`, `WATCH OUT`) | Reinforces the core takeaway at key words | Subtle fade-rise entry on cue activation |
| **Momentum Bar** | Vertical White/Black split bar + plain text | Replaces intimidating `+0.42` decimals | Shows *"Balanced"*, *"White has the initiative"*, etc. |

---

## 4. Declarative Screenplay Schema (`src/types/lesson.ts`)

Lessons are authored as pure TypeScript/JSON screenplays (`OpeningLesson`), separating content from player mechanics:

```ts
interface LessonBeat {
  id: string;
  chapterId: string;
  title: string;
  fen: string;               // Verified board state after this beat's move
  moveSan?: string;          // e.g. "Bc4"
  moveFrom?: Square;
  moveTo?: Square;
  evalScore: number;         // Centipawns from White's perspective
  evalLabel: string;         // Beginner-friendly momentum label
  voiceover: string;         // Conversational narration script
  estimatedDurationSec: number;
  audioSegmentUrl?: string;  // Optional pre-rendered studio MP3/WAV
  wordTimings?: WordTiming[];// Optional exact word timestamps
  arrows: ArrowCue[];
  highlights: SquareHighlightCue[];
  ghosts: GhostMoveCue[];
  camera?: CameraFocus;
  callout?: KineticCallout;
  checkpoint?: CheckpointConfig;
}
```

Cues support an optional `atWord` (matched case-insensitively against words in `voiceover`) or `atProgress` (`0..1`) so arrows, highlights, and ghost pieces appear **right as the narrator speaks the corresponding idea**.

---

## 5. Hybrid Voiceover & Word-Sync Pipeline

The `NarratorController` (`src/engine/narrator.ts`) abstracts playback behind one timeline clock:

1. **Prototype Mode (Zero Setup):** Automatically computes word slots across `estimatedDurationSec / playbackRate`, drives `window.speechSynthesis` (selecting a natural English voice) + `requestAnimationFrame` karaoke cursor. Even if speech synthesis is muted or unsupported, captions and timed visual cues run smoothly on the beat clock.
2. **Studio Gemini TTS / Human Voiceover Mode (Drop-In Upgrade):**
   * Run `npm run generate:vo` (`scripts/generate-voiceover.mjs`) with `GEMINI_API_KEY` set (using **Gemini 3.8 Flash TTS** `gemini-3.8-flash-tts` via the Interactions API `/v1beta/interactions`), or align human recordings with WhisperX.
   * The script writes `public/audio/<lessonId>/<beatId>.wav` plus `manifest.json` containing `{ audioUrl, durationSec, wordTimings: [{ word, startSec, endSec }] }` (e.g., `public/audio/italian-game/manifest.json`).
   * On startup, the player checks for `/audio/<lessonId>/manifest.json` and seamlessly upgrades every beat to studio audio with `audio.currentTime` word synchronization.

---

## 6. "What If?" Sandbox Engine Architecture

To guarantee instant, offline, zero-CORS/COOP reliability on standard web hosting:
* `src/engine/fastSearch.ts` is a small dependency-free engine that scores every legal move (about 900 ms), run inside `src/engine/chessWorker.ts`. It is only used outside the book.
* `src/data/generated/moveReviews.json` holds Stockfish scores for every legal move in every book, film and sparring position. After changing the book, run `npm run generate:reviews` with `STOCKFISH_PATH` set. Stockfish itself is not shipped.
* `src/engine/moveReview.ts` turns scores into plain-English explanations, `src/engine/positionGuide.ts` builds the plans shown past theory, and `src/engine/coach.ts` picks the score source. Hand-written notes live in `src/data/moveNotes.ts`.
* `src/engine/engineService.ts` wraps the worker with `score()` and `evaluate(fen)`.
* The adapter boundary is UCI-clean so single-threaded Stockfish WASM can be dropped in later without touching any UI code.

---

## 7. 4-Opening Starter Pack & Build Roadmap

| Episode | Side | Core Beginner Theme | Status |
| :--- | :--- | :--- | :--- |
| **1. The Italian Game** | White | Fast development, `f7` weakness, `c3–d4` center | **Built (Pilot Episode)** |
| **2. The London System** | White | Repeatable `Bf4 + e3 + c3` pyramid against anything | Planned (Episode 2) |
| **3. The Caro-Kann Defense** | Black | Solid `c6–d5` counter-strike vs `1.e4` without traps | Planned (Episode 3) |
| **4. Queen's Gambit Declined** | Black | Classical `d5 + e6` center defense & light-bishop activation | Planned (Episode 4) |

### Post-Pilot Milestones
1. **Usability Test Pilot #1** with 5–8 players under 900 ELO (track rewind heatmaps & unassisted sparring transfer).
2. **Visual Timeline Authoring Studio** — click words in a transcript to pin arrows/highlights and export `OpeningLesson` JSON directly.
3. **Remotion MP4 Exporter** — render the exact same `BoardStage` + studio audio timeline into 16:9 YouTube explainers and 9:16 Shorts.
