import { Chess } from 'chess.js';
import type { OpeningLesson } from '../types/lesson';

/**
 * Helper to compute an exact, guaranteed-legal FEN by playing a sequence of SAN moves
 * from the starting position (or an optional custom FEN).
 */
function fenAfter(moves: string[], startFen?: string): string {
  const chess = new Chess(startFen);
  for (const san of moves) {
    const res = chess.move(san);
    if (!res) {
      throw new Error(`Invalid screenplay move "${san}" in sequence [${moves.join(' ')}]`);
    }
  }
  return chess.fen();
}

const HOOK_FEN = fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']);
const START_FEN = new Chess().fen();
const AFTER_E4 = fenAfter(['e4']);
const AFTER_E4_E5 = fenAfter(['e4', 'e5']);
const AFTER_NC6 = fenAfter(['e4', 'e5', 'Nf3', 'Nc6']);
const AFTER_BC4 = HOOK_FEN;
const AFTER_BC5 = fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']);
const AFTER_NF6 = fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6']);
const AFTER_NG5 = fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5']);
const AFTER_C3_NF6 = fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6']);
const AFTER_D4 = fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4']);
const AFTER_EXD4_CXD4 = fenAfter([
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
]);

export const ITALIAN_GAME_LESSON: OpeningLesson = {
  id: 'italian-game',
  title: 'The Italian Game',
  side: 'white',
  eloRange: '400–900 ELO',
  durationLabel: '3 min interactive film',
  tagline: 'Take the center, aim straight at Black’s weakest square, and build an unstoppable pawn duo.',
  status: 'available',
  chapters: [
    {
      id: 'act-1-hook',
      actNumber: 1,
      title: 'The Hook: f7',
      subtitle: 'Why this 500-year-old opening still crushes beginners',
      badge: 'Act 1 · Hook',
    },
    {
      id: 'act-2-setup',
      actNumber: 2,
      title: 'The Golden Setup',
      subtitle: 'Control the center, develop with threats, lock onto f7',
      badge: 'Act 2 · Setup',
    },
    {
      id: 'act-3-watchout',
      actNumber: 3,
      title: 'Watch Out & Strike',
      subtitle: 'Avoid the classic knight blunder and build the c3–d4 center',
      badge: 'Act 3 · Traps & Plan',
    },
    {
      id: 'act-4-sparring',
      actNumber: 4,
      title: 'Ready to Play',
      subtitle: 'Lock it into muscle memory against real beginner replies',
      badge: 'Act 4 · Sparring',
    },
  ],
  beats: [
    // ACT 1: THE HOOK
    {
      id: 'hook-1-laser',
      chapterId: 'act-1-hook',
      title: 'The Achilles’ Heel on f7',
      fen: HOOK_FEN,
      moveSan: 'Bc4',
      moveFrom: 'f1',
      moveTo: 'c4',
      evalScore: 35,
      evalLabel: 'White aims at a target',
      voiceover:
        'Look closely at that bishop on c4. It is staring straight across the board at one fragile square: f7, guarded only by Black’s king.',
      estimatedDurationSec: 8.5,
      arrows: [
        { id: 'laser-f7', from: 'c4', to: 'f7', variant: 'idea', atWord: 'staring' },
      ],
      highlights: [
        { square: 'c4', variant: 'plan', atWord: 'bishop' },
        { square: 'f7', variant: 'gold', label: 'Only King defends', pulse: true, atWord: 'f7' },
        { square: 'e8', variant: 'threat', atWord: 'king' },
      ],
      ghosts: [],
      camera: {
        quadrant: 'black-king',
        spotlightSquares: ['c4', 'd5', 'e6', 'f7', 'e8'],
      },
      callout: {
        text: 'f7: Only Defended by the King',
        subtext: 'The single weakest square in Black’s camp',
        tone: 'idea',
        atWord: 'fragile',
      },
    },
    {
      id: 'hook-2-rewind',
      chapterId: 'act-1-hook',
      title: 'Fast Pieces, Instant Pressure',
      fen: HOOK_FEN,
      evalScore: 35,
      evalLabel: 'White controls the initiative',
      voiceover:
        'In just three moves, the Italian Game gets your pieces flying into battle and puts Black on edge. Let’s rewind to move one and build it step by step.',
      estimatedDurationSec: 8.0,
      arrows: [
        { from: 'c4', to: 'f7', variant: 'idea', atWord: 'three' },
        { from: 'f3', to: 'e5', variant: 'plan', atWord: 'battle' },
      ],
      highlights: [
        { square: 'e4', variant: 'plan', atWord: 'three' },
        { square: 'f3', variant: 'plan', atWord: 'pieces' },
        { square: 'c4', variant: 'gold', atWord: 'pieces' },
      ],
      ghosts: [
        { id: 'ghost-qk', from: 'c4', to: 'f7', piece: 'wB', label: 'Future pressure', atWord: 'edge' },
      ],
      camera: { quadrant: 'full' },
      callout: {
        text: '3 Moves → Maximum Activity',
        subtext: 'Rewinding to Move 1…',
        tone: 'idea',
        atWord: 'rewind',
      },
    },

    // ACT 2: THE GOLDEN SETUP
    {
      id: 'setup-1-e4',
      chapterId: 'act-2-setup',
      title: 'Move 1: Claim the Center',
      fen: AFTER_E4,
      moveSan: 'e4',
      moveFrom: 'e2',
      moveTo: 'e4',
      evalScore: 25,
      evalLabel: 'Balanced · White opens space',
      voiceover:
        'Start by marching your king’s pawn two squares forward. One move claims central territory and immediately opens two highways for your queen and bishop.',
      estimatedDurationSec: 8.5,
      arrows: [
        { from: 'f1', to: 'c4', variant: 'plan', atWord: 'highways' },
        { from: 'd1', to: 'h5', variant: 'idea', atWord: 'queen' },
      ],
      highlights: [
        { square: 'e4', variant: 'plan', label: 'Center anchor', atWord: 'central' },
        { square: 'd5', variant: 'gold', atWord: 'territory' },
        { square: 'f5', variant: 'gold', atWord: 'territory' },
      ],
      ghosts: [],
      camera: { quadrant: 'center' },
      callout: {
        text: 'Control the Center + Free Your Bishop',
        tone: 'idea',
        atWord: 'highways',
      },
    },
    {
      id: 'setup-2-e5-checkpoint-nf3',
      chapterId: 'act-2-setup',
      title: 'Your Turn: Develop With a Threat',
      fen: AFTER_E4_E5,
      moveSan: 'e5',
      moveFrom: 'e7',
      moveTo: 'e5',
      evalScore: 20,
      evalLabel: 'Balanced · Both stake the center',
      voiceover:
        'Black copies you to fight for the center. Your turn: bring out a knight so it develops toward the middle and attacks Black’s pawn right away.',
      estimatedDurationSec: 8.0,
      arrows: [
        { from: 'g1', to: 'f3', variant: 'plan', atWord: 'knight' },
        { from: 'f3', to: 'e5', variant: 'threat', atWord: 'attacks' },
      ],
      highlights: [
        { square: 'e5', variant: 'threat', label: 'Target!', pulse: true, atWord: 'attacks' },
      ],
      ghosts: [],
      camera: { quadrant: 'center' },
      callout: {
        text: 'Your Turn · Attack While Developing',
        tone: 'idea',
        atWord: 'turn',
      },
      checkpoint: {
        prompt: 'Bring out your kingside knight to attack Black’s pawn on e5.',
        expectedUci: ['g1f3'],
        expectedSan: 'Nf3',
        successVoiceover:
          'Nice! Your knight leaps into the action, grabs central control, and forces Black to defend that e5 pawn immediately.',
        hintPieceSquare: 'g1',
        hintTargetSquare: 'f3',
        commonMistakes: {
          d1h5: {
            moveSan: 'Qh5',
            moveUci: 'd1h5',
            headline: 'Careful — Scholar’s Mate Trap Habit!',
            voiceover:
              'Bringing the queen out on move two is a classic beginner trap. After g6, your queen gets chased around while Black develops for free. Let’s develop the knight first!',
            refutationArrows: [
              { from: 'g7', to: 'g6', variant: 'threat' },
              { from: 'g6', to: 'h5', variant: 'threat' },
            ],
            ghostMoves: [{ from: 'g7', to: 'g6', piece: 'bP', label: 'Chases Queen' }],
          },
          f1c4: {
            moveSan: 'Bc4',
            moveUci: 'f1c4',
            headline: 'Right destination, slightly early!',
            voiceover:
              'We definitely want the bishop on c4 soon! Developing the knight first is even sharper because it creates an immediate threat on e5.',
            refutationArrows: [{ from: 'g1', to: 'f3', variant: 'plan' }],
          },
          d2d4: {
            moveSan: 'd4',
            moveUci: 'd2d4',
            headline: 'That’s the Center Game!',
            voiceover:
              'Pushing d4 opens the board early, but your queen will have to recapture on d4 and lose time. Keep it clean and bring out your knight to f3.',
            refutationArrows: [{ from: 'g1', to: 'f3', variant: 'plan' }],
          },
        },
        fallbackMistakeVoiceover:
          'Good try, though our rule here is: develop a piece toward the center with a threat. Look at your knight on g1.',
      },
    },
    {
      id: 'setup-3-nf3-nc6-checkpoint-bc4',
      chapterId: 'act-2-setup',
      title: 'Your Turn: Lock Onto f7',
      fen: AFTER_NC6,
      moveSan: 'Nc6',
      moveFrom: 'b8',
      moveTo: 'c6',
      evalScore: 25,
      evalLabel: 'White leads development',
      voiceover:
        'Black defends the pawn with their knight. Now unleash your light-squared bishop onto the active diagonal that aims straight at f7.',
      estimatedDurationSec: 8.0,
      arrows: [
        { from: 'c6', to: 'e5', variant: 'idea', atWord: 'defends' },
        { from: 'f1', to: 'c4', variant: 'plan', atWord: 'diagonal' },
        { from: 'c4', to: 'f7', variant: 'idea', atWord: 'f7' },
      ],
      highlights: [
        { square: 'f7', variant: 'gold', label: 'Weak spot', pulse: true, atWord: 'f7' },
      ],
      ghosts: [],
      camera: { quadrant: 'full' },
      callout: {
        text: 'Your Turn · Aim at f7',
        tone: 'idea',
        atWord: 'unleash',
      },
      checkpoint: {
        prompt: 'Place your light-squared bishop where it attacks the f7 diagonal.',
        expectedUci: ['f1c4'],
        expectedSan: 'Bc4',
        successVoiceover:
          'Boom—the Italian Game! Your bishop slices across the board toward f7, and you are already just one move away from castling.',
        hintPieceSquare: 'f1',
        hintTargetSquare: 'c4',
        commonMistakes: {
          f1b5: {
            moveSan: 'Bb5',
            moveUci: 'f1b5',
            headline: 'That’s the Ruy Lopez (Spanish Opening)!',
            voiceover:
              'Bb5 is a famous grandmaster move, pinning the knight! Today we want the Italian bishop on c4, targeting f7 directly.',
            refutationArrows: [{ from: 'f1', to: 'c4', variant: 'plan' }],
          },
          b1c3: {
            moveSan: 'Nc3',
            moveUci: 'b1c3',
            headline: 'Solid, but a bit passive here',
            voiceover:
              'Nc3 develops a piece, yet it misses the chance to put pressure on f7 and clear your kingside for castling. Swing the bishop out to c4!',
            refutationArrows: [{ from: 'f1', to: 'c4', variant: 'plan' }],
          },
          d2d4: {
            moveSan: 'd4',
            moveUci: 'd2d4',
            headline: 'That enters the Scotch Game!',
            voiceover:
              'Pushing d4 immediately trades center pawns and enters the Scotch Game. For the Italian, bring your bishop to c4 first.',
            refutationArrows: [{ from: 'f1', to: 'c4', variant: 'plan' }],
          },
        },
        fallbackMistakeVoiceover:
          'Not quite—look at your light-squared bishop on f1. Which square puts it on the open diagonal toward Black’s king?',
      },
    },
    {
      id: 'setup-4-italian-reached',
      chapterId: 'act-2-setup',
      title: 'The Italian Game Position',
      fen: AFTER_BC4,
      moveSan: 'Bc4',
      moveFrom: 'f1',
      moveTo: 'c4',
      evalScore: 35,
      evalLabel: 'White ready to castle & attack',
      voiceover:
        'Look how harmonious White’s pieces are. Your center pawn holds space, your knight watches the middle, your bishop targets f7, and your king can castle anytime.',
      estimatedDurationSec: 8.5,
      arrows: [
        { from: 'c4', to: 'f7', variant: 'idea', atWord: 'targets' },
        { from: 'e1', to: 'g1', variant: 'plan', atWord: 'castle' },
      ],
      highlights: [
        { square: 'e4', variant: 'plan', atWord: 'center' },
        { square: 'f3', variant: 'plan', atWord: 'knight' },
        { square: 'c4', variant: 'plan', atWord: 'bishop' },
        { square: 'f7', variant: 'gold', pulse: true, atWord: 'f7' },
      ],
      ghosts: [],
      camera: { quadrant: 'full' },
      callout: {
        text: 'Golden Rule: Center · Pieces · Castle',
        tone: 'success',
        atWord: 'harmonious',
      },
    },

    // ACT 3: WATCH OUT & STRIKE
    {
      id: 'watchout-1-two-knights-trap',
      chapterId: 'act-3-watchout',
      title: 'Watch Out! When Black Plays Nf6',
      fen: AFTER_NF6,
      moveSan: 'Nf6',
      moveFrom: 'g8',
      moveTo: 'f6',
      evalScore: 25,
      evalLabel: 'Sharp battle · Watch e4 & f7',
      voiceover:
        'Sometimes Black counter-attacks your e4 pawn right away with Nf6. Do not panic—and do not blindly grab on e5 if the knight is defended, or play carelessly!',
      estimatedDurationSec: 9.0,
      arrows: [
        { from: 'f6', to: 'e4', variant: 'threat', atWord: 'counter-attacks' },
        { from: 'f3', to: 'e5', variant: 'threat', atWord: 'grab' },
      ],
      highlights: [
        { square: 'e4', variant: 'threat', label: 'Attacked!', pulse: true, atWord: 'e4' },
        { square: 'c6', variant: 'gold', label: 'Guards e5', atWord: 'defended' },
      ],
      ghosts: [
        { from: 'f3', to: 'e5', piece: 'wN', label: 'Blunder! Nc6 captures', atWord: 'grab' },
      ],
      camera: { quadrant: 'center' },
      callout: {
        text: 'Trap Alert: e5 Is Protected by c6!',
        subtext: '4.Nxe5? loses a knight to 4...Nxe5',
        tone: 'trap',
        atWord: 'grab',
      },
    },
    {
      id: 'watchout-2-fried-liver-preview',
      chapterId: 'act-3-watchout',
      title: 'The Secret Weapon: Double-Teaming f7',
      fen: AFTER_NG5,
      moveSan: 'Ng5',
      moveFrom: 'f3',
      moveTo: 'g5',
      evalScore: 45,
      evalLabel: 'White threatens f7 twice',
      voiceover:
        'Against Nf6, aggressive players even jump the knight to g5, teaming up with the bishop to attack f7 twice! If Black ignores it, Nxf7 wins material on the spot.',
      estimatedDurationSec: 9.0,
      arrows: [
        { from: 'g5', to: 'f7', variant: 'threat', atWord: 'teaming' },
        { from: 'c4', to: 'f7', variant: 'idea', atWord: 'bishop' },
      ],
      highlights: [
        { square: 'f7', variant: 'threat', label: '2 attackers vs 1!', pulse: true, atWord: 'twice' },
      ],
      ghosts: [
        { from: 'g5', to: 'f7', piece: 'wN', label: 'Forks Queen & Rook!', atWord: 'Nxf7' },
      ],
      camera: {
        quadrant: 'kingside',
        spotlightSquares: ['c4', 'g5', 'f7', 'd8', 'h8'],
      },
      callout: {
        text: '2 Attackers on f7 → Queen & Rook Fork',
        tone: 'warning',
        atWord: 'material',
      },
    },
    {
      id: 'watchout-3-bc5-checkpoint-c3',
      chapterId: 'act-3-watchout',
      title: 'Your Turn: Build the Dream Center',
      fen: AFTER_BC5,
      moveSan: 'Bc5',
      moveFrom: 'f8',
      moveTo: 'c5',
      evalScore: 30,
      evalLabel: 'White ready to seize the center',
      voiceover:
        'More often, beginners mirror you with Bc5. Now comes the big Italian plan: prepare to slam d4 into the center with tempo! Which pawn move sets up d4?',
      estimatedDurationSec: 9.0,
      arrows: [
        { from: 'c2', to: 'c3', variant: 'plan', atWord: 'prepare' },
        { from: 'd2', to: 'd4', variant: 'idea', atWord: 'slam' },
      ],
      highlights: [
        { square: 'd4', variant: 'gold', label: 'Next move!', pulse: true, atWord: 'd4' },
        { square: 'c5', variant: 'threat', atWord: 'tempo' },
      ],
      ghosts: [
        { from: 'd2', to: 'd4', piece: 'wP', label: 'Hits the bishop!', atWord: 'tempo' },
      ],
      camera: { quadrant: 'center' },
      callout: {
        text: 'Your Turn · Prepare d4!',
        tone: 'idea',
        atWord: 'plan',
      },
      checkpoint: {
        prompt: 'Play the quiet pawn move that supports pushing d4 on the very next turn.',
        expectedUci: ['c2c3'],
        expectedSan: 'c3',
        successVoiceover:
          'Spot on! Playing c3 protects d4 so next move you can march into the center and force Black’s bishop to retreat.',
        hintPieceSquare: 'c2',
        hintTargetSquare: 'c3',
        commonMistakes: {
          c4f7: {
            moveSan: 'Bxf7+',
            moveUci: 'c4f7',
            headline: 'Hold on — don’t give away the bishop!',
            voiceover:
              'Sacrificing on f7 right now just hands Black a free bishop after Kxf7, because no knight is backing it up! Support your center with c3 instead.',
            refutationArrows: [{ from: 'e8', to: 'f7', variant: 'threat' }],
            ghostMoves: [{ from: 'e8', to: 'f7', piece: 'bK', label: 'Free Bishop!' }],
          },
          e1g1: {
            moveSan: 'O-O',
            moveUci: 'e1g1',
            headline: 'Castling is super safe — now learn the aggressive plan!',
            voiceover:
              'Castling kingside is always a great practical move! In this episode, let’s also practice the sharp c3 idea to prepare a fast d4 strike.',
            refutationArrows: [{ from: 'c2', to: 'c3', variant: 'plan' }],
          },
          b1c3: {
            moveSan: 'Nc3',
            moveUci: 'b1c3',
            headline: 'Blocks our c3 pawn break',
            voiceover:
              'Putting the knight on c3 blocks the c-pawn, making it harder to build a big e4 + d4 pawn duo. Try c3 first!',
            refutationArrows: [{ from: 'c2', to: 'c3', variant: 'plan' }],
          },
        },
        fallbackMistakeVoiceover:
          'Think about how to back up the d4 square with another pawn before jumping forward. Check your c-pawn!',
      },
    },
    {
      id: 'watchout-4-c3-d4-strike',
      chapterId: 'act-3-watchout',
      title: 'The Classic c3–d4 Breakthrough',
      fen: AFTER_C3_NF6,
      moveSan: 'Nf6',
      moveFrom: 'g8',
      moveTo: 'f6',
      evalScore: 40,
      evalLabel: 'White launches d4',
      voiceover:
        'After you play c3 and Black brings out their knight, you immediately strike with d4, attacking both the pawn on e5 and the bishop on c5!',
      estimatedDurationSec: 8.0,
      arrows: [
        { from: 'd2', to: 'd4', variant: 'plan', atWord: 'strike' },
        { from: 'd4', to: 'c5', variant: 'threat', atWord: 'bishop' },
        { from: 'd4', to: 'e5', variant: 'threat', atWord: 'pawn' },
      ],
      highlights: [
        { square: 'd4', variant: 'gold', label: 'Forks pawn & bishop', pulse: true, atWord: 'attacking' },
      ],
      ghosts: [
        { from: 'd2', to: 'd4', piece: 'wP', label: 'Double attack!', atWord: 'strike' },
      ],
      camera: { quadrant: 'center' },
      callout: {
        text: 'Pawn Strike: d4 Hits Two Targets',
        tone: 'success',
        atWord: 'attacking',
      },
    },
    {
      id: 'watchout-5-center-payoff',
      chapterId: 'act-3-watchout',
      title: 'The Dream Italian Center',
      fen: AFTER_EXD4_CXD4,
      moveSan: 'cxd4',
      moveFrom: 'c3',
      moveTo: 'd4',
      evalScore: 65,
      evalLabel: 'White owns the center',
      voiceover:
        'When Black captures on d4 and you take back with the c-pawn, look at your reward: two proud pawns side by side in the center, and Black’s bishop must run away!',
      estimatedDurationSec: 9.0,
      arrows: [
        { from: 'd4', to: 'c5', variant: 'threat', atWord: 'run' },
        { from: 'e4', to: 'e5', variant: 'idea', atWord: 'center' },
      ],
      highlights: [
        { square: 'd4', variant: 'plan', label: 'Center duo', atWord: 'pawns' },
        { square: 'e4', variant: 'plan', label: 'Center duo', atWord: 'pawns' },
        { square: 'c5', variant: 'threat', atWord: 'bishop' },
      ],
      ghosts: [],
      camera: { quadrant: 'center' },
      callout: {
        text: 'e4 + d4 Pawn Duo = Complete Control',
        tone: 'success',
        atWord: 'reward',
      },
    },

    // ACT 4: GRADUATION TO GUIDED SPARRING
    {
      id: 'act4-recap',
      chapterId: 'act-4-sparring',
      title: 'Your 3-Step Italian Blueprint',
      fen: AFTER_D4,
      evalScore: 45,
      evalLabel: 'Ready for real games',
      voiceover:
        'You now know the Italian Game inside out: claim e4, attack with Nf3, aim Bc4 at f7, and strike with c3 and d4. Ready to test it live? Jump into Guided Sparring!',
      estimatedDurationSec: 9.0,
      arrows: [
        { from: 'c4', to: 'f7', variant: 'idea', atWord: 'Bc4' },
        { from: 'e1', to: 'g1', variant: 'plan', atWord: 'Guided' },
      ],
      highlights: [
        { square: 'e4', variant: 'plan', atWord: 'claim' },
        { square: 'f3', variant: 'plan', atWord: 'Nf3' },
        { square: 'c4', variant: 'gold', atWord: 'Bc4' },
        { square: 'd4', variant: 'gold', atWord: 'd4' },
      ],
      ghosts: [],
      camera: { quadrant: 'full' },
      callout: {
        text: 'Episode Complete · Unlock Sparring Drill',
        tone: 'success',
        atWord: 'Sparring',
      },
    },
  ],

  sparringLines: [
    {
      id: 'sparring-classical-bc5',
      title: '1. The Classical Reply (3...Bc5)',
      difficulty: 'Core',
      description: 'Practice the complete Italian Game setup and launch the signature c3 + d4 center break.',
      opponentIntro: 'Black mirrors your bishop on c5. Execute the 5-move Italian blueprint!',
      steps: [
        {
          id: 'c-step-1',
          fen: START_FEN,
          prompt: 'Move 1: Claim the center and open lines for your bishop.',
          acceptedMoves: [
            {
              uci: 'e2e4',
              san: 'e4',
              coachingPraise: 'Great start! Center claimed.',
              opponentReplySan: 'e5',
              opponentReplyComment: 'Black meets you in the middle with e5.',
            },
          ],
          hintPieceSquare: 'e2',
          hintTargetSquare: 'e4',
          mistakeNudge: 'Start with the king’s pawn two squares forward to e4.',
        },
        {
          id: 'c-step-2',
          fen: fenAfter(['e4', 'e5']),
          prompt: 'Move 2: Develop your knight while attacking Black’s e5 pawn.',
          acceptedMoves: [
            {
              uci: 'g1f3',
              san: 'Nf3',
              coachingPraise: 'Nice tempo move attacking e5!',
              opponentReplySan: 'Nc6',
              opponentReplyComment: 'Black defends e5 with Nc6.',
            },
          ],
          hintPieceSquare: 'g1',
          hintTargetSquare: 'f3',
          mistakeNudge: 'Bring your kingside knight from g1 to f3 to pressure e5.',
        },
        {
          id: 'c-step-3',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6']),
          prompt: 'Move 3: Aim your light-squared bishop at f7.',
          acceptedMoves: [
            {
              uci: 'f1c4',
              san: 'Bc4',
              coachingPraise: 'That’s the Italian! Eyes locked on f7.',
              opponentReplySan: 'Bc5',
              opponentReplyComment: 'Black mirrors you with Bc5.',
            },
          ],
          hintPieceSquare: 'f1',
          hintTargetSquare: 'c4',
          mistakeNudge: 'Swing your bishop from f1 to c4.',
        },
        {
          id: 'c-step-4',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']),
          prompt: 'Move 4: Prepare the d4 center strike (or castle kingside).',
          acceptedMoves: [
            {
              uci: 'c2c3',
              san: 'c3',
              coachingPraise: 'Text-book! c3 gets d4 ready.',
              opponentReplySan: 'Nf6',
              opponentReplyComment: 'Black develops Nf6, attacking e4.',
            },
            {
              uci: 'e1g1',
              san: 'O-O',
              coachingPraise: 'King is safe! You can still play c3 and d4 next.',
              opponentReplySan: 'Nf6',
              opponentReplyComment: 'Black develops Nf6.',
            },
          ],
          hintPieceSquare: 'c2',
          hintTargetSquare: 'c3',
          mistakeNudge: 'Play c3 to support d4 on the next move.',
        },
        {
          id: 'c-step-5',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6']),
          prompt: 'Move 5: Strike the center! Push d4 (or defend with d3).',
          acceptedMoves: [
            {
              uci: 'd2d4',
              san: 'd4',
              coachingPraise: 'Masterpiece! You attacked e5 and Bc5 at the same time.',
            },
            {
              uci: 'd2d3',
              san: 'd3',
              coachingPraise: 'Solid Giuoco Pianissimo! Your e4 pawn is rock solid and your bishop is ready.',
            },
          ],
          hintPieceSquare: 'd2',
          hintTargetSquare: 'd4',
          mistakeNudge: 'Push your d-pawn to d4 to attack Black’s bishop and center!',
        },
      ],
    },
    {
      id: 'sparring-two-knights',
      title: '2. The Two Knights Counter (3...Nf6)',
      difficulty: 'Trap Check',
      description: 'Black attacks e4 immediately instead of copying you. Stay calm, protect your center, and castle.',
      opponentIntro: 'Black skips Bc5 and goes straight after your e4 pawn with Nf6!',
      steps: [
        {
          id: 'tk-step-1',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6']),
          prompt: 'Move 3: Enter the Italian Game!',
          acceptedMoves: [
            {
              uci: 'f1c4',
              san: 'Bc4',
              coachingPraise: 'Bishop lands on c4!',
              opponentReplySan: 'Nf6',
              opponentReplyComment: 'Watch out! Black plays Nf6, attacking your e4 pawn.',
            },
          ],
          hintPieceSquare: 'f1',
          hintTargetSquare: 'c4',
          mistakeNudge: 'Develop your bishop to c4.',
        },
        {
          id: 'tk-step-2',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6']),
          prompt: 'Move 4: Don’t blunder on e5! Defend e4 solidly with d3 (or launch Ng5).',
          acceptedMoves: [
            {
              uci: 'd2d3',
              san: 'd3',
              coachingPraise: 'Smart and solid! e4 is locked down and your dark bishop is free.',
              opponentReplySan: 'Bc5',
              opponentReplyComment: 'Black brings out the bishop to c5.',
            },
            {
              uci: 'f3g5',
              san: 'Ng5',
              coachingPraise: 'Fearless! Double attack on f7!',
              opponentReplySan: 'd5',
              opponentReplyComment: 'Black blocks the diagonal with d5.',
            },
          ],
          hintPieceSquare: 'd2',
          hintTargetSquare: 'd3',
          mistakeNudge: 'Support your e4 pawn cleanly with d3 (avoid Nxe5, which loses to Nxe5!).',
        },
        {
          id: 'tk-step-3',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5']),
          prompt: 'Move 5: Tuck your king into safety!',
          acceptedMoves: [
            {
              uci: 'e1g1',
              san: 'O-O',
              coachingPraise: 'King castled! Now you have a rock-solid Italian setup.',
              opponentReplySan: 'd6',
              opponentReplyComment: 'Black plays d6 to support e5.',
            },
            {
              uci: 'c2c3',
              san: 'c3',
              coachingPraise: 'Preparing d4 and giving your bishop an escape square on b3!',
              opponentReplySan: 'd6',
              opponentReplyComment: 'Black plays d6.',
            },
          ],
          hintPieceSquare: 'e1',
          hintTargetSquare: 'g1',
          mistakeNudge: 'Castle kingside (drag your king two squares to g1) to keep it safe!',
        },
        {
          id: 'tk-step-4',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5', 'O-O', 'd6']),
          prompt: 'Move 6: Expand with c3 (preparing d4) or develop your queenside knight.',
          acceptedMoves: [
            {
              uci: 'c2c3',
              san: 'c3',
              coachingPraise: 'Bravo! You built a textbook beginner-proof Italian position.',
            },
            {
              uci: 'b1c3',
              san: 'Nc3',
              coachingPraise: 'Clean development! All your pieces are ready for the middlegame.',
            },
          ],
          hintPieceSquare: 'c2',
          hintTargetSquare: 'c3',
          mistakeNudge: 'Play c3 to prepare d4, or bring out your knight to c3.',
        },
      ],
    },
    {
      id: 'sparring-passive-h6',
      title: '3. Punish Passive Play (3...h6?)',
      difficulty: 'Punish Mistakes',
      description: 'When beginners waste moves on the edge of the board, seize the full center immediately!',
      opponentIntro: 'Your opponent plays timidly—show them why center control wins games!',
      steps: [
        {
          id: 'pp-step-1',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'd6']),
          prompt: 'Black defended e5 passively with d6 instead of Nc6. Still bring out Bc4!',
          acceptedMoves: [
            {
              uci: 'f1c4',
              san: 'Bc4',
              coachingPraise: 'Awesome! Aiming straight at f7.',
              opponentReplySan: 'h6',
              opponentReplyComment: 'Black wastes a move on h6! Time to punish that.',
            },
          ],
          hintPieceSquare: 'f1',
          hintTargetSquare: 'c4',
          mistakeNudge: 'Develop your light-squared bishop to c4.',
        },
        {
          id: 'pp-step-2',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'h6']),
          prompt: 'Black wasted time on h6! Seize the full center right away with d4!',
          acceptedMoves: [
            {
              uci: 'd2d4',
              san: 'd4',
              coachingPraise: 'Boom! Since Black never played Nc6, you don’t even need c3 first—d4 hits immediately!',
              opponentReplySan: 'Bg4',
              opponentReplyComment: 'Black pins your knight with Bg4.',
            },
          ],
          hintPieceSquare: 'd2',
          hintTargetSquare: 'd4',
          mistakeNudge: 'Push d4 right now to open up Black’s cramped position!',
        },
        {
          id: 'pp-step-3',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'h6', 'd4', 'Bg4']),
          prompt: 'Castle safely or capture on e5 to open the f7 diagonal even wider!',
          acceptedMoves: [
            {
              uci: 'd4e5',
              san: 'dxe5',
              coachingPraise: 'Sharp! Opening lines while ahead in development crushes passive setups.',
            },
            {
              uci: 'e1g1',
              san: 'O-O',
              coachingPraise: 'Safe and strong! Your rook is coming to the center next.',
            },
          ],
          hintPieceSquare: 'd4',
          hintTargetSquare: 'e5',
          mistakeNudge: 'Capture on e5 (dxe5) or castle kingside (O-O)!',
        },
      ],
    },
    {
      id: 'sparring-evans-gambit',
      title: '4. Evans Gambit Assault (4.b4!)',
      difficulty: 'Gambit',
      description: 'Offer your b-pawn to deflect Black’s bishop and unleash blazing central development.',
      opponentIntro: 'Black mirrors you with Bc5. Launch the romantic Evans Gambit with b4!',
      steps: [
        {
          id: 'eg-step-1',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']),
          prompt: 'Move 4: Sacrifice the b-pawn to gain massive speed!',
          acceptedMoves: [
            {
              uci: 'b2b4',
              san: 'b4',
              coachingPraise: 'Bold! Black’s bishop is challenged immediately.',
              opponentReplySan: 'Bxb4',
              opponentReplyComment: 'Black grabs the pawn with Bxb4.',
            },
          ],
          hintPieceSquare: 'b2',
          hintTargetSquare: 'b4',
          mistakeNudge: 'Push your b-pawn two squares to b4 to launch the Evans Gambit!',
        },
        {
          id: 'eg-step-2',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4']),
          prompt: 'Move 5: Hit the bishop with tempo and prepare d4!',
          acceptedMoves: [
            {
              uci: 'c2c3',
              san: 'c3',
              coachingPraise: 'Classic Evans tempo! Now d4 comes next.',
              opponentReplySan: 'Ba5',
              opponentReplyComment: 'Black tucks the bishop back to a5.',
            },
          ],
          hintPieceSquare: 'c2',
          hintTargetSquare: 'c3',
          mistakeNudge: 'Attack Black’s bishop with c3!',
        },
        {
          id: 'eg-step-3',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5']),
          prompt: 'Move 6: Blast open the center immediately!',
          acceptedMoves: [
            {
              uci: 'd2d4',
              san: 'd4',
              coachingPraise: 'Wide-open diagonals! Both bishops roar to life.',
              opponentReplySan: 'exd4',
              opponentReplyComment: 'Black captures on d4.',
            },
          ],
          hintPieceSquare: 'd2',
          hintTargetSquare: 'd4',
          mistakeNudge: 'Strike the center immediately with d4!',
        },
        {
          id: 'eg-step-4',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4']),
          prompt: 'Move 7: Ignore the pawn for now and castle straight into the attack!',
          acceptedMoves: [
            {
              uci: 'e1g1',
              san: 'O-O',
              coachingPraise: 'Textbook Evans Gambit! Your rook joins the attack while Black’s king stays stuck.',
            },
          ],
          hintPieceSquare: 'e1',
          hintTargetSquare: 'g1',
          mistakeNudge: 'Castle kingside (O-O) to keep blazing development speed!',
        },
      ],
    },
    {
      id: 'sparring-fried-liver',
      title: '5. Fried Liver Attack (4.Ng5 d5)',
      difficulty: 'Gambit',
      description: 'Double-attack f7, accept the central exchange, and launch the iconic knight sacrifice!',
      opponentIntro: 'Black plays Two Knights (3...Nf6). Go straight for f7 with Ng5!',
      steps: [
        {
          id: 'fl-step-1',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6']),
          prompt: 'Move 4: Team up with your bishop to threaten f7 twice!',
          acceptedMoves: [
            {
              uci: 'f3g5',
              san: 'Ng5',
              coachingPraise: 'Direct double attack on f7!',
              opponentReplySan: 'd5',
              opponentReplyComment: 'Black blocks the diagonal with d5.',
            },
          ],
          hintPieceSquare: 'f3',
          hintTargetSquare: 'g5',
          mistakeNudge: 'Leap your knight from f3 to g5 to target f7!',
        },
        {
          id: 'fl-step-2',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5']),
          prompt: 'Move 5: Capture the pawn on d5!',
          acceptedMoves: [
            {
              uci: 'e4d5',
              san: 'exd5',
              coachingPraise: 'Nice! You attack the knight on c6.',
              opponentReplySan: 'Nxd5',
              opponentReplyComment: 'Uh-oh! Black recaptures with Nxd5—inviting the Fried Liver!',
            },
          ],
          hintPieceSquare: 'e4',
          hintTargetSquare: 'd5',
          mistakeNudge: 'Capture on d5 with your e4 pawn (exd5).',
        },
        {
          id: 'fl-step-3',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5']),
          prompt: 'Move 6: Unleash the Fried Liver sacrifice on f7 (or play the Lolli 6.d4)!',
          acceptedMoves: [
            {
              uci: 'g5f7',
              san: 'Nxf7',
              coachingPraise: 'Boom! Forking the queen and rook!',
              opponentReplySan: 'Kxf7',
              opponentReplyComment: 'Black is forced to take on f7.',
            },
            {
              uci: 'd2d4',
              san: 'd4',
              coachingPraise: 'The deadly Lolli Attack! Even stronger positionally, keeping Nxf7 loaded.',
              opponentReplySan: 'exd4',
              opponentReplyComment: 'Black captures on d4.',
            },
          ],
          hintPieceSquare: 'g5',
          hintTargetSquare: 'f7',
          mistakeNudge: 'Sacrifice the knight on f7 (Nxf7) to drag the king into the open!',
        },
        {
          id: 'fl-step-4',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7']),
          prompt: 'Move 7: Check Black’s king while attacking the pinned d5 knight!',
          acceptedMoves: [
            {
              uci: 'd1f3',
              san: 'Qf3+',
              coachingPraise: 'Fried Liver perfection! Follow up with Nc3 next to pile onto d5.',
            },
          ],
          hintPieceSquare: 'd1',
          hintTargetSquare: 'f3',
          mistakeNudge: 'Swing your queen to f3 for a devastating check and double attack!',
        },
      ],
    },
    {
      id: 'sparring-blackburne-trap',
      title: '6. Defuse the Blackburne Trap (3...Nd4?!)',
      difficulty: 'Punish Mistakes',
      description: 'Spot the sneaky beginner trap 3...Nd4?! — skip the poisoned e5 pawn and take cleanly!',
      opponentIntro: 'Black offers a bait pawn with 3...Nd4?! Stay cool and punish the trap.',
      steps: [
        {
          id: 'bt-step-1',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4']),
          prompt: 'Trap check! Resist greedy 4.Nxe5? (Qg5!). Trade the knight safely on d4!',
          acceptedMoves: [
            {
              uci: 'f3d4',
              san: 'Nxd4',
              coachingPraise: 'Trap dodged! Clean refutation.',
              opponentReplySan: 'exd4',
              opponentReplyComment: 'Black recaptures with the e-pawn, losing center harmony.',
            },
            {
              uci: 'c2c3',
              san: 'c3',
              coachingPraise: 'Smart! Kicks the knight out immediately.',
              opponentReplySan: 'Nxf3+',
              opponentReplyComment: 'Black trades knights with check.',
            },
          ],
          hintPieceSquare: 'f3',
          hintTargetSquare: 'd4',
          mistakeNudge: 'Capture Black’s knight on d4 (Nxd4) — do NOT take e5 or you allow Qg5!',
        },
        {
          id: 'bt-step-2',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxd4', 'exd4']),
          prompt: 'Move 5: Keep accelerating your lead in development!',
          acceptedMoves: [
            {
              uci: 'e1g1',
              san: 'O-O',
              coachingPraise: 'Safe king, huge lead in development—Black’s trap backfired completely!',
            },
            {
              uci: 'c2c3',
              san: 'c3',
              coachingPraise: 'Undermines Black’s overextended d4 pawn immediately!',
            },
          ],
          hintPieceSquare: 'e1',
          hintTargetSquare: 'g1',
          mistakeNudge: 'Castle kingside (O-O) or challenge d4 with c3.',
        },
        {
          id: 'bt-step-3',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxd4', 'exd4', 'O-O', 'Nf6']),
          prompt: 'Move 6: Expand in the center with e5 or prepare d3/c3.',
          acceptedMoves: [
            {
              uci: 'e4e5',
              san: 'e5',
              coachingPraise: 'Strong! Kicks the knight backward while dominating the board.',
            },
            {
              uci: 'c2c3',
              san: 'c3',
              coachingPraise: 'Clean! Opens up the board while your king is already tucked away.',
            },
          ],
          hintPieceSquare: 'e4',
          hintTargetSquare: 'e5',
          mistakeNudge: 'Push e5 to hit Black’s knight or challenge d4 with c3!',
        },
      ],
    },
    {
      id: 'sparring-giuoco-pianissimo',
      title: '7. Giuoco Pianissimo Mastery (4.d3 & Bb3)',
      difficulty: 'Positional',
      description: 'Play the quiet, rock-solid Italian favored by modern grandmasters: d3, c3, O-O, and Bb3.',
      opponentIntro: 'Black plays calmly with Bc5 and d6. Build an unbreakable positional squeeze!',
      steps: [
        {
          id: 'gp-step-1',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']),
          prompt: 'Move 4: Enter the Giuoco Pianissimo with the solid pawn push d3.',
          acceptedMoves: [
            {
              uci: 'd2d3',
              san: 'd3',
              coachingPraise: 'Ultra-solid! Opens your dark-squared bishop without rushing.',
              opponentReplySan: 'Nf6',
              opponentReplyComment: 'Black brings out the kingside knight.',
            },
          ],
          hintPieceSquare: 'd2',
          hintTargetSquare: 'd3',
          mistakeNudge: 'Play d3 to lock in the Giuoco Pianissimo structure.',
        },
        {
          id: 'gp-step-2',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6']),
          prompt: 'Move 5: Play c3 to prepare future space and give your bishop a retreat square.',
          acceptedMoves: [
            {
              uci: 'c2c3',
              san: 'c3',
              coachingPraise: 'Exact! Your c4 bishop now has a permanent home on b3/c2.',
              opponentReplySan: 'd6',
              opponentReplyComment: 'Black mirrors solidly with d6.',
            },
          ],
          hintPieceSquare: 'c2',
          hintTargetSquare: 'c3',
          mistakeNudge: 'Push c3 to build flexible control over d4 and prepare a bishop retreat.',
        },
        {
          id: 'gp-step-3',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6']),
          prompt: 'Move 6: Castle kingside to connect your future maneuvers.',
          acceptedMoves: [
            {
              uci: 'e1g1',
              san: 'O-O',
              coachingPraise: 'King is safe! Ready for Re1 and Nbd2–f1–g3.',
              opponentReplySan: 'a6',
              opponentReplyComment: 'Black gives the c5 bishop air on a7.',
            },
          ],
          hintPieceSquare: 'e1',
          hintTargetSquare: 'g1',
          mistakeNudge: 'Castle kingside (O-O) first.',
        },
        {
          id: 'gp-step-4',
          fen: fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6', 'O-O', 'a6']),
          prompt: 'Move 7: Tuck your Italian bishop safely onto b3 (or bring Re1 into play).',
          acceptedMoves: [
            {
              uci: 'c4b3',
              san: 'Bb3',
              coachingPraise: 'Grandmaster Italian! Your bishop stays safe and eyes f7 forever.',
            },
            {
              uci: 'f1e1',
              san: 'Re1',
              coachingPraise: 'Textbook prophylaxis! Clears f1 for the famous Nbd2–f1–g3 trip.',
            },
          ],
          hintPieceSquare: 'c4',
          hintTargetSquare: 'b3',
          mistakeNudge: 'Retreat your bishop to b3 so Black can’t harass it with ...Na5.',
        },
      ],
    },
  ],
};
