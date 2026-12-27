import { Chess } from 'chess.js';
import type { MoveNote } from '../engine/moveReview';
import { normalizeFenKey } from './openingSuggestions';

/**
 * Hand-written explanations for the wrong turns beginners take most often in the
 * Italian Game. They sit on top of the generated explanation, which adds the exact
 * refutation. A test checks that each note agrees with the Stockfish verdict.
 *
 * Format: [moves so far, move, headline, why]
 */
type NoteRow = [path: string, san: string, headline: string, why: string];

const I = 'e4 e5 Nf3 Nc6 Bc4';

/** Moves that should be taken back. */
export const WRONG_MOVE_NOTES: NoteRow[] = [
  // Getting to the Italian
  ['e4 e5', 'Ke2', 'The king is not a developing piece', 'Moving the king on move two gives up castling for the whole game and blocks the queen and the f1 bishop at the same time.'],
  ['e4 e5', 'f3', 'f3 weakens your own king', 'It takes the best square away from the g1 knight, develops nothing and opens the diagonals from h4 and c5 toward your king.'],
  ['e4 e5 Nf3 Nc6', 'Nxe5', 'The e5 pawn is protected', 'Black’s knight on c6 is there for exactly this reason. You would trade a knight, worth three points, for one pawn.'],
  ['e4 e5 Nf3 Nc6', 'Ng5', 'Too early: the queen is watching g5', 'The jump to g5 only works when Black’s own knight on f6 blocks the queen on d8. Here the queen simply takes your knight.'],

  // Giuoco Piano, move 4
  [`${I} Bc5`, 'Ng5', 'Ng5 only works against 3...Nf6', 'In the Two Knights Defense the black knight on f6 hides g5 from the queen. After 3...Bc5 that knight is still on g8, so the queen on d8 takes on g5 for free.'],
  [`${I} Bc5`, 'Bxf7+', 'One attacker is not enough on f7', 'The f7 pawn is weak, but only the bishop attacks it. The king takes and you have no knight or queen ready to follow up. A sacrifice needs a second attacker that arrives at once.'],
  [`${I} Bc5`, 'Nxe5', 'The e5 pawn is protected', 'The knight on c6 takes back, and Black’s own bishop on c5 is already aimed at f2. You lose a piece and the attack goes the other way.'],
  [`${I} Bc5`, 'g4', 'Do not open your own king', 'You are about to castle kingside, so the g-pawn is your king’s front door. Black does not need to attack it, because you just opened it.'],

  // Giuoco Piano main line
  [`${I} Bc5 c3 Nf6`, 'Ng5', 'Black can just castle', 'With the bishop already on c5, Black answers Ng5 by castling. The rook then guards f7, your knight will be chased by h6, and you have lost two moves.'],
  [`${I} Bc5 c3 Nf6`, 'Qb3', 'The f7 attack is too slow', 'Two pieces aim at f7, but castling protects it with the rook. After that your queen can be chased by the knight coming to a5, which also hits your bishop.'],
  [`${I} Bc5 c3 Nf6 d4 exd4`, 'Nxd4', 'Take back with the pawn', 'The whole point of c3 was to recapture with a pawn and own d4 and e4 together. If the knight takes, the big center disappears and e4 stays under attack.'],

  // Two Knights
  [`${I} Nf6`, 'Nxe5', 'A free pawn that costs a knight', 'Your e4 pawn is attacked, so grabbing e5 feels like a fair trade. It is not: the c6 knight takes your knight, and the e4 pawn is still hanging.'],
  [`${I} Nf6`, 'h3', 'Your e4 pawn is hanging', 'Black’s last move attacked e4. h3 stops nothing that matters right now. Protect the pawn with d3, or make a bigger threat with Ng5.'],
  [`${I} Nf6`, 'c3', 'Right idea, wrong moment', 'c3 is the plan after 3...Bc5. Here Black has attacked e4 first, and c3 does not protect it. It even takes the c3 square away from the knight that could help.'],
  [`${I} Nf6`, 'Bxf7+', 'f7 needs two attackers', 'The king takes the bishop and there is no quick follow-up. If you want f7, play Ng5 first so that the knight and the bishop attack it together.'],
  [`${I} Nf6 Ng5 d5`, 'Bxd5', 'Take with the pawn, not the bishop', 'After Nxd5 the queen on d8 suddenly sees your knight on g5, because the f6 knight has moved. Taking with the pawn keeps that line closed and wins time on the c6 knight.'],
  [`${I} Nf6 Ng5 d5 exd5 Na5`, 'Nxf7', 'The knight has no support any more', 'The pawn on d5 now blocks your own bishop, so f7 is attacked only by the knight. The king takes it and Black is a piece up.'],
  [`${I} Nf6 Ng5 d5 exd5 Na5`, 'Bb3', 'Use the check first', 'Black gets to trade the bishop and chase your knight as well. Bb5+ saves the bishop with check, so Black has no time for either.'],
  [`${I} Nf6 Ng5 d5 exd5 Nxd5`, 'Bxd5', 'You trade away your attacker', 'The bishop on c4 is what makes f7 weak. After the queen takes back on d5 she also attacks g2, and your knight on g5 is left without a partner.'],
  [`${I} Nf6 Ng5 Nxe4`, 'Nxe4', 'You let Black off the hook', 'Black has just ignored the threat to f7. If you trade knights instead, Black plays d5, forks your bishop and knight, and is completely fine.'],

  // Blackburne trap and others
  [`${I} Nd4`, 'Nxe5', 'This is the trap', 'Black left e5 unprotected on purpose. The queen comes to g5 and attacks your knight and the g2 pawn together. If you then take on f7, Qxg2 leads to a quick mate against your own king.'],
  [`${I} h6`, 'Bxf7+', 'Nothing follows up', 'The king steps up, takes the bishop and walks back later. You need a knight or queen next to the bishop before a sacrifice on f7 works.'],
  [`${I} Bc5 b4 Bxb4`, 'Nxe5', 'Speed, not pawns', 'You gave the b-pawn to win time. Taking on e5 throws that away, because the knight on c6 simply captures.'],
  [`${I} Bc5 d3 Nf6 c3 d6`, 'Bxf7+', 'Closed position, no attack', 'With pawns on d3 and d6 there are no open lines for your other pieces. The king takes the bishop and is perfectly safe.'],

  // Black errors: these are chances for White
  [`${I}`, 'Ke7', 'Black’s king is stuck', 'The king blocks the queen and the f8 bishop and can never castle. Open the center before Black can untangle.'],
  [`${I} Nd4 Nxd4 exd4 O-O`, 'Bc5', 'A natural move with a hole in it', 'The bishop protects d4 but nothing protects the bishop. That matters because the queen can reach h5, where she checks a king on f7 and looks along the row at c5.'],
  [`${I} d6 Nc3 Bg4 h3`, 'Bh5', 'The pin is not real', 'A pin only works if the piece behind it is worth more than what you can win by breaking it. On h5 the bishop is unprotected, so your knight may move after all.'],
];

/** Moves that are not mistakes but deserve an honest word. */
export const PLAYABLE_MOVE_NOTES: NoteRow[] = [
  [`${I} Nf6 d4 exd4`, 'Nxd4', 'Playable, but e4 falls', 'Recapturing looks natural, but Black’s knight simply takes the e4 pawn. Castling or pushing e5 asks Black much harder questions.'],
  ['e4 e5', 'Qh5', 'Playable, but it teaches bad habits', 'It threatens the e5 pawn and hopes for Scholar’s Mate. Black defends with Nc6, then gains time on your queen with g6 or Nf6. You get no advantage against anyone who knows the trick.'],
  [`${I} Nf6`, 'Nc3', 'Natural, but it allows the fork trick', 'It protects e4, yet Black can play Nxe4 anyway. After Nxe4 comes d5, a pawn fork on your bishop and knight, and Black gets the piece back with an easy game.'],
  [`${I} Bc5`, 'Nc3', 'Solid development', 'Nothing is wrong with it. You give up the c3 and d4 plan and play the quieter Italian Four Knights instead.'],
  [`${I} Bc5`, 'h3', 'Useful, but not urgent', 'It stops a pin on g4 before it exists. It costs nothing serious, but c3 or castling does more for your position.'],
];

const NOTES = new Map<string, MoveNote>();
for (const [path, san, headline, why] of [...WRONG_MOVE_NOTES, ...PLAYABLE_MOVE_NOTES]) {
  const chess = new Chess();
  for (const move of path.split(' ')) chess.move(move);
  const key = normalizeFenKey(chess.fen());
  const move = chess.move(san);
  NOTES.set(`${key}|${move.from}${move.to}`, { headline, why });
}

export function getMoveNote(fen: string, uci: string): MoveNote | null {
  return NOTES.get(`${normalizeFenKey(fen)}|${uci.slice(0, 4)}`) ?? null;
}
