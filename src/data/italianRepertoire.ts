/**
 * Extended Italian Game repertoire: main lines carried deeper, plus the sidelines
 * a 400-900 player actually meets. Written as plain data so openingSuggestions.ts
 * can merge it into the book (positions are keyed by FEN, so transpositions join up).
 *
 * After changing anything here, run `npm run generate:reviews` to refresh the
 * Stockfish verdicts in src/data/generated/moveReviews.json.
 */
export type RepertoireEntry = [san: string, label: string, explanation: string];

export interface RepertoireNode {
  moves: string[];
  eco: string;
  name: string;
  subline: string;
  entries: RepertoireEntry[];
}

const ITALIAN = 'e4 e5 Nf3 Nc6 Bc4';
const GIUOCO = `${ITALIAN} Bc5`;
const TWO_KNIGHTS = `${ITALIAN} Nf6`;

const nodes: RepertoireNode[] = [];

function section(root: string, eco: string, name: string) {
  return (path: string, subline: string, ...entries: RepertoireEntry[]) => {
    nodes.push({
      moves: `${root} ${path}`.trim().split(/\s+/),
      eco,
      name,
      subline,
      entries,
    });
  };
}

// ---------------------------------------------------------------------------
// Reaching the Italian by other move orders
// ---------------------------------------------------------------------------
const bishopsOpening = section('e4 e5 Bc4', 'C23', "Bishop's Opening");
bishopsOpening('', 'Same bishop, different move order',
  ['Nf6', 'Berlin Defense', 'Attacks e4 straight away, before White has a knight out.'],
  ['Nc6', 'Toward the Italian', 'Natural development. After Nf3 we are back in the Italian Game.'],
  ['Bc5', 'Classical', 'Copies White. Nf3 next will usually lead back to the Italian.']);
bishopsOpening('Nc6', 'One move from the Italian',
  ['Nf3', 'Back to the Italian', 'Attacks e5 and reaches the normal Italian Game position.']);
bishopsOpening('Nf6', 'e4 needs a guard',
  ['d3', 'Guard e4', 'Protects the e4 pawn and opens the dark-squared bishop. Nf3 follows next.']);
bishopsOpening('Bc5', 'Symmetrical bishops',
  ['Nf3', 'Attack e5', 'Develops with a threat on e5 and normally returns to the Italian.']);

const philidor = section('e4 e5 Nf3 d6', 'C41', 'Philidor Defense');
philidor('', 'Solid but cramped',
  ['d4', 'Take the center', 'Black has blocked in the f8 bishop, so White grabs space at once.'],
  ['Bc4', 'Italian setup', 'Keeps the Italian plan: bishop to c4, then d4 without needing c3 first.']);
philidor('Bc4', 'Italian setup against 2...d6',
  ['Be7', 'Careful development', 'Prepares Nf6 and castling and keeps g5 covered.'],
  ['Nf6', 'Hit e4', 'Active, but it lets White try Ng5 with pressure on f7.'],
  ['h6', 'Stop Ng5', 'Prevents a knight jump but spends a move that develops nothing.']);
philidor('Bc4 h6', 'Black spent a move on the edge',
  ['d4', 'Take the center', 'White is ahead in development, so opening the center makes sense now.'],
  ['c3', 'Build first', 'A calmer way to prepare d4.']);

// ---------------------------------------------------------------------------
// Giuoco Piano with c3
// ---------------------------------------------------------------------------
const giuoco = section(GIUOCO, 'C54', 'Giuoco Piano');
giuoco('c3 Nf6 O-O', 'White castles and offers e4',
  ['Nxe4', 'Take the pawn', 'Critical. White answers d4 and gets open lines for the pawn.'],
  ['O-O', 'Castle too', 'Safe and sensible. Black keeps the tension.'],
  ['d6', 'Support e5', 'Solid, and it opens the c8 bishop.']);
giuoco('c3 Nf6 O-O Nxe4', 'Is the e4 pawn free?',
  ['d4', 'Open the center', 'Hits the c5 bishop and opens files toward a king that has not castled.']);
giuoco('c3 Nf6 O-O Nxe4 d4', 'Black must react in the center',
  ['d5', 'Counter-punch', 'The best answer: supports the e4 knight and hits the c4 bishop.'],
  ['exd4', 'Grab more', 'Greedy. It opens the e-file while Black’s king is still on it.']);
giuoco('c3 Nf6 O-O O-O', 'Both kings are safe',
  ['d4', 'Strike now', 'Uses the c3 support to hit e5 and the c5 bishop together.'],
  ['d3', 'Slow build', 'Protects e4 and keeps every piece on the board.']);
giuoco('c3 Nf6 O-O d6', 'Black holds e5',
  ['d4', 'Take space', 'Gains time on the bishop and builds the big center.'],
  ['d3', 'Slow build', 'Protects e4 and heads for the quiet Italian.']);

giuoco('c3 Nf6 d4 Bb6', 'Black retreats instead of trading',
  ['Nxe5', 'Win a pawn cleanly', 'Black did not capture on d4, so e5 hangs. After Nxe5 dxe5 the new e5 pawn also kicks the f6 knight.'],
  ['dxe5', 'Take with the pawn', 'Also wins the pawn, but it allows Ng4 with some counterplay against f2.']);
giuoco('c3 Nf6 d4 Bb6 Nxe5', 'Black takes back',
  ['Nxe5', 'Trade', 'Black removes the knight but the d-pawn recaptures with tempo.']);
giuoco('c3 Nf6 d4 Bb6 Nxe5 Nxe5', 'Recapture with tempo',
  ['dxe5', 'Recapture', 'White is a pawn up and the f6 knight is attacked.']);
giuoco('c3 Nf6 d4 Bb6 dxe5', 'The knight on f6 has to move',
  ['Ng4', 'Attack f2 and e5', 'The most troublesome try: the knight eyes f2 and the e5 pawn.'],
  ['Nxe4', 'Take on e4', 'Looks natural but runs into Qd5, which hits e4 and f7 together.']);
giuoco('c3 Nf6 d4 Bb6 dxe5 Nxe4', 'A tactical chance',
  ['Qd5', 'Double attack', 'One queen move threatens mate on f7 and the loose knight on e4.']);
giuoco('c3 Nf6 d4 Bb6 dxe5 Ng4', 'Meet the raid on f2',
  ['Bxf7+', 'Break up the king', 'After Kxf7, Ng5+ and then Qxg4 White regains the piece and Black can no longer castle.'],
  ['O-O', 'Cover f2', 'The calm choice. The rook protects f2, but Black gets the e5 pawn back.']);

giuoco('c3 Nf6 d4 exd4 cxd4 Bb6', 'Black gives White a free hand',
  ['e5', 'Kick the knight', 'The strongest push. The f6 knight is attacked and has no comfortable square.'],
  ['d5', 'Kick the other knight', 'Also strong. It drives the c6 knight away and prepares e5 next.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb6 e5', 'The f6 knight is attacked',
  ['d5', 'Counter-attack', 'Black hits the bishop instead of moving the knight.'],
  ['Ne4', 'Jump forward', 'An active square, but White can attack the knight again with Bd5.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb6 d5', 'The c6 knight must move',
  ['Ne7', 'Toward the kingside', 'Allows e5, and Black’s pieces trip over each other.'],
  ['Na5', 'Hit the bishop', 'Attacks c4, though the knight sits on the edge.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb6 d5 Ne7', 'Keep rolling',
  ['e5', 'Second push', 'Drives the other knight back too. Black has no room to breathe.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb6 d5 Na5', 'Save the bishop',
  ['Bd3', 'Step back and guard e4', 'Keeps the bishop, protects e4 and leaves the a5 knight stranded.']);

giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4', 'Black grabs e4',
  ['Bxb4', 'Trade bishops', 'Removes the checking bishop and pulls the c6 knight off its square.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4 Bxb4', 'Forced recapture',
  ['Nxb4', 'Recapture', 'The only way to get the piece back.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4 Bxb4 Nxb4', 'Win the piece back',
  ['Bxf7+', 'Pull the king out', 'A temporary sacrifice. After Kxf7, Qb3+ picks up the b4 knight.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4 Bxb4 Nxb4 Bxf7+ Kxf7', 'Fork time',
  ['Qb3+', 'Check and win b4', 'Checks the king and attacks the knight on b4 with one move.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4 Bxb4 Nxb4 Bxf7+ Kxf7 Qb3+', 'Black blocks and hits back',
  ['d5', 'Block and develop', 'Frees the c8 bishop and holds the e4 knight in place.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4 Bxb4 Nxb4 Bxf7+ Kxf7 Qb3+ d5', 'Material is about to be level',
  ['Ne5+', 'Check first', 'Brings the knight to a strong post before taking on b4.'],
  ['Qxb4', 'Take the knight', 'Equal material, and Black’s king has lost the right to castle.']);

giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5', 'An isolated d-pawn appears',
  ['Nxd5', 'Blockade', 'Takes back and plants a knight right in front of the d4 pawn.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 O-O', 'Active pieces against a weak pawn',
  ['O-O', 'Castle', 'Gets the king off the open e-file.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 O-O O-O', 'The classic isolated-pawn middlegame',
  ['Ne5', 'Central outpost', 'The d4 pawn supports a knight on e5, the best square on the board.'],
  ['Re1', 'Open file', 'Puts the rook on the open e-file before deciding on a plan.'],
  ['Qb3', 'Pressure d5', 'Adds a second attacker to the d5 knight.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 Qb3', 'Two attackers on d5',
  ['Nce7', 'Support d5', 'Solid. The second knight holds the blockade.'],
  ['Na5', 'Hit the queen', 'Forces White to decide at once. Qa4+ makes the knight step back.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 Qb3 Nce7', 'Finish development',
  ['O-O', 'Castle', 'King to safety, then rook to e1.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 O-O', 'Black waits, so White expands',
  ['e5', 'Gain space', 'Kicks the f6 knight now that Black has not challenged with d5.'],
  ['O-O', 'Castle', 'Also fine. The center is not running away.']);

giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4', 'White is gambiting a pawn',
  ['O-O', 'Castle into the attack', 'Breaks the pin and gets the rook ready for the e-file.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 d5', 'Black hits back in the center',
  ['exd5', 'Capture', 'Clears the center and gains time on the c6 knight if Black is careless.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 d5 exd5', 'Recapture on d5',
  ['Nxd5', 'Recapture', 'Attacks the pinned c3 knight a second time.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 d5 exd5 Nxd5', 'The c3 knight is under fire',
  ['O-O', 'Castle', 'Ends the pin. If Black grabs on c3, White gets quick play on the open lines.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Nxc3', 'Black goes pawn hunting',
  ['bxc3', 'Recapture', 'Takes back and attacks the b4 bishop.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Nxc3 bxc3', 'Danger zone for Black',
  ['d5', 'Give it back', 'The sensible choice. It blocks the c4 bishop before anything breaks.'],
  ['Bxc3', 'Greedy grab', 'Loses time while White’s whole army joins the attack.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Nxc3 bxc3 Bxc3 Ba3', 'Black’s king is trapped in the center',
  ['d5', 'Hit the bishop', 'Best. It gains time on c4 before White opens more lines.'],
  ['d6', 'Block the diagonal', 'Shuts the a3 bishop out but is slower, and White’s attack arrives first.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 d5 Ne5', 'Black counter-attacks the bishop',
  ['bxc3', 'Take the bishop', 'White wins a piece back and opens the position.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 d5 Ne5 bxc3', 'Black takes the bishop',
  ['Nxc4', 'Take back', 'Black is a pawn up for the moment, but the pieces are scattered.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 d5 Ne5 bxc3 Nxc4', 'Fork both knights',
  ['Qd4', 'Hit both knights', 'Attacks c4, e4 and looks at g7. White wins a knight back with a good game.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 d5 Bf6 Re1', 'The pinned knight will fall',
  ['Ne7', 'Tuck the knight away', 'The c6 knight was attacked, and here it also shields the king.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 d5 Bf6 Re1 Ne7 Rxe4', 'White has the piece back',
  ['d6', 'Hold the center', 'Stops d6 by White and opens the c8 bishop.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 d5 Bf6 Re1 Ne7 Rxe4 d6', 'Main line of the Møller Attack',
  ['Bg5', 'Challenge the defender', 'Trades off the bishop that guards Black’s king.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 bxc3', 'Black must return some time',
  ['d5', 'Shut the diagonal', 'Defends the e4 knight and hits the c4 bishop.']);
giuoco('c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 bxc3 d5', 'The c4 bishop is attacked',
  ['Bd3', 'Save the bishop', 'The d5 pawn attacked c4. From d3 the bishop also questions the e4 knight.'],
  ['Re1', 'Pressure e4', 'Sharper: attacks the knight on the open file and leaves c4 hanging for a moment.']);

giuoco('c3 Nf6 d4 exd4 e5 Ne4', 'Black avoids d5',
  ['Bd5', 'Attack the knight', 'Hits the unprotected e4 knight and keeps an eye on f7.']);
giuoco('c3 Nf6 d4 exd4 e5 d5 Bb5', 'The knight jumps in',
  ['Ne4', 'Central knight', 'Finds an excellent square instead of retreating.']);
giuoco('c3 Nf6 d4 exd4 e5 d5 Bb5 Ne4 cxd4', 'Save the c5 bishop',
  ['Bb6', 'Retreat', 'Keeps the bishop aimed at d4.'],
  ['Bb4+', 'Check', 'Tries to trade a pair of pieces and win time.']);
giuoco('c3 Nf6 d4 exd4 e5 d5 Bb5 Ne4 cxd4 Bb6 Nc3', 'White challenges e4',
  ['O-O', 'Castle', 'Black’s king is safe and the e4 knight is still supported.']);
giuoco('c3 Nf6 d4 exd4 e5 d5 Bb5 Ne4 cxd4 Bb6 Nc3 O-O', 'White has space, Black has e4',
  ['Be3', 'Protect d4', 'Holds the center and finishes development.'],
  ['Bxc6', 'Double the pawns', 'Removes a piece that attacks d4 and leaves Black with c-pawn weaknesses.']);
giuoco('c3 Nf6 d4 exd4 e5 d5 Bb5 Ne4 cxd4 Bb6 O-O', 'White keeps it simple',
  ['O-O', 'Castle', 'Both sides are ready for the middlegame.']);

const semiClosed = section(`${GIUOCO} c3 d6`, 'C53', 'Giuoco Piano: 4...d6');
semiClosed('d4', 'The c5 bishop is hit',
  ['exd4', 'Trade', 'The main move. It avoids losing a pawn on e5.'],
  ['Bb6', 'Retreat', 'Keeps the tension but allows White to choose the moment to trade.']);
semiClosed('d4 exd4', 'Rebuild the center',
  ['cxd4', 'Recapture', 'White gets the ideal pawn duo on d4 and e4.']);
semiClosed('d4 exd4 cxd4', 'Where does the bishop go?',
  ['Bb6', 'Retreat', 'Keeps an eye on d4.'],
  ['Bb4+', 'Check', 'Asks White how to block. The bishop may be traded.']);
semiClosed('d4 exd4 cxd4 Bb4+', 'Block with a developing move',
  ['Nc3', 'Develop and block', 'Brings a knight out and keeps the d4 and e4 duo.'],
  ['Bd2', 'Offer a trade', 'Simple and safe.']);
semiClosed('d4 exd4 cxd4 Bb6 Nc3', 'White owns the center',
  ['Nf6', 'Develop', 'Black finishes kingside development and gets ready to castle.']);
semiClosed('d4 exd4 cxd4 Bb6 Nc3 Nf6', 'Finish the setup',
  ['O-O', 'Castle', 'King safe, center strong. White is comfortably better.'],
  ['Be3', 'Protect d4', 'Backs up the pawn before Black pins the f3 knight.']);
semiClosed('d4 exd4 cxd4 Bb6 h3', 'White stops the pin',
  ['Nf6', 'Hit e4', 'Develops with a threat.']);
semiClosed('d4 Bb6', 'Black keeps the center closed',
  ['dxe5', 'Trade', 'Opens the position while White is better developed.'],
  ['O-O', 'Castle', 'Safe and flexible. The chance to trade on e5 stays.'],
  ['h3', 'Stop the pin', 'Prevents Bg4, which would pressure d4.']);
semiClosed('d3', 'A quiet Italian',
  ['Nf6', 'Develop', 'Reaches the main Giuoco Pianissimo setup.']);

const qe7 = section(`${GIUOCO} c3 Qe7`, 'C53', 'Giuoco Piano: 4...Qe7');
qe7('d4', 'Black must not lose the center',
  ['Bb6', 'Hold e5', 'The point of Qe7: the pawn on e5 stays protected.'],
  ['exd4', 'Give up the center', 'Lets White have the big pawn duo for free.']);
qe7('O-O', 'White castles first',
  ['d6', 'Support e5', 'Black keeps the pawn chain solid.'],
  ['Nf6', 'Develop', 'Hits e4 and prepares to castle.']);
qe7('d4 Bb6 O-O', 'White has more space',
  ['d6', 'Reinforce e5', 'Opens the c8 bishop.'],
  ['Nf6', 'Develop', 'Attacks e4.']);
qe7('d4 Bb6 O-O d6', 'White improves calmly',
  ['h3', 'Stop Bg4', 'Prevents the pin on the knight that guards d4.'],
  ['a4', 'Gain queenside space', 'Threatens a5 to trap or chase the b6 bishop.']);
qe7('d4 Bb6 O-O Nf6', 'e4 needs support',
  ['Re1', 'Guard e4', 'The rook protects the pawn and faces the black queen.']);

// ---------------------------------------------------------------------------
// Giuoco Pianissimo (d3)
// ---------------------------------------------------------------------------
const quiet = section(GIUOCO, 'C50', 'Giuoco Pianissimo');
quiet('O-O Nf6', 'e4 is attacked',
  ['d3', 'Guard e4', 'Protects the pawn and opens the dark-squared bishop.'],
  ['c3', 'Offer e4', 'Lets Black take on e4 and answers with d4.']);
quiet('O-O d6', 'Black plays solidly',
  ['c3', 'Prepare d4', 'The standard Italian plan still works.'],
  ['d3', 'Quiet build', 'Protects e4 in advance.']);
quiet('d3 d6', 'Black builds a wall',
  ['c3', 'Support d4', 'Makes room for the bishop on b3 or c2 and prepares d4.'],
  ['O-O', 'Castle', 'Always useful.']);
quiet('d3 Nf6 O-O', 'White is castled',
  ['d6', 'Support e5', 'The most common reply.'],
  ['O-O', 'Castle', 'Keeps d5 available in one move.']);
quiet('d3 Nf6 O-O d6', 'The standard quiet Italian',
  ['c3', 'Support d4', 'The key pawn move. It also gives the bishop a retreat.'],
  ['h3', 'Stop Bg4', 'Prevents an annoying pin on f3.']);
quiet('d3 Nf6 c3 O-O', 'Black castles early',
  ['O-O', 'Castle too', 'Matches Black and keeps every plan open.'],
  ['Bb3', 'Prepare for d5', 'Moves the bishop before Black can hit it with d5.']);
quiet('d3 Nf6 c3 O-O O-O', 'Will Black play d5?',
  ['d5', 'Break in the center', 'The active choice. It opens the game but leaves e5 a little loose.'],
  ['d6', 'Stay solid', 'Back to the main quiet structure.'],
  ['a6', 'Make a retreat square', 'Gives the c5 bishop a home on a7.']);
quiet('d3 Nf6 c3 O-O O-O d5', 'Take the pawn',
  ['exd5', 'Trade', 'Opens the e-file toward the pawn on e5.']);
quiet('d3 Nf6 c3 O-O O-O d5 exd5', 'Recapture',
  ['Nxd5', 'Centralize', 'The knight is active but e5 now needs constant care.']);
quiet('d3 Nf6 c3 O-O O-O d5 exd5 Nxd5', 'Target e5',
  ['Re1', 'Attack e5', 'The rook and knight both press the e5 pawn.'],
  ['b4', 'Chase the bishop', 'Gains space and asks where the c5 bishop is going.']);
quiet('d3 Nf6 c3 a6', 'Black prepares a7 for the bishop',
  ['O-O', 'Castle', 'Nothing is urgent, so finish king safety.'],
  ['Bb3', 'Step back early', 'Avoids any Na5 or b5 that gains time.']);
quiet('d3 Nf6 c3 d6 Bb3', 'White tucks the bishop away',
  ['a6', 'Room on a7', 'Copies the idea and keeps the c5 bishop.'],
  ['O-O', 'Castle', 'Natural.']);
quiet('d3 Nf6 c3 d6 a4', 'White takes queenside space',
  ['a6', 'Room on a7', 'Prevents a5 from causing trouble for the bishop.'],
  ['a5', 'Stop the advance', 'Fixes the pawns but gives up the b5 square.']);
quiet('d3 Nf6 c3 d6 O-O O-O', 'Everyone is castled: now the maneuvering starts',
  ['Re1', 'Support e4', 'Frees f1 for the knight route b1 to d2 to f1 to g3.'],
  ['h3', 'Stop pins', 'Takes g4 away from Black’s bishop and knight.'],
  ['Bb3', 'Safe bishop', 'Avoids Na5 gaining time.'],
  ['a4', 'Queenside space', 'Restrains b5 and prepares a5.']);
quiet('d3 Nf6 c3 d6 O-O O-O Re1', 'White starts the knight tour',
  ['a6', 'Room on a7', 'Protects the c5 bishop from being chased.'],
  ['a5', 'Claim queenside space', 'Stops b4.']);
quiet('d3 Nf6 c3 d6 O-O O-O Re1 a6', 'Keep the bishop',
  ['Bb3', 'Safe bishop', 'Stays on the f7 diagonal, out of reach of Na5 and b5.'],
  ['a4', 'Restrain b5', 'Also gives the bishop a2 as a retreat.']);
quiet('d3 Nf6 c3 d6 O-O O-O h3', 'White waits usefully',
  ['a6', 'Room on a7', 'The usual reply.'],
  ['h6', 'Copy', 'Stops Bg5.']);
quiet('d3 Nf6 c3 d6 O-O a6 Re1', 'Rook to the e-file',
  ['Ba7', 'Tuck the bishop away', 'Avoids being hit by b4 or d4.'],
  ['O-O', 'Castle', 'Natural.']);
quiet('d3 Nf6 c3 d6 O-O a6 a4', 'White holds back b5',
  ['Ba7', 'Tuck the bishop away', 'Keeps the long diagonal toward f2.'],
  ['O-O', 'Castle', 'Natural.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 O-O', 'Quiet maneuvering',
  ['Re1', 'Support e4', 'Clears f1 for the knight.'],
  ['h3', 'Stop pins', 'Useful before the knight tour.'],
  ['Nbd2', 'Start the tour', 'The knight heads for f1 and then g3.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 h3', 'Black castles next',
  ['O-O', 'Castle', 'Completes development.'],
  ['h6', 'Stop Bg5', 'A common waiting move.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 Re1', 'Rook in place',
  ['O-O', 'Castle', 'Natural.'],
  ['Ng4', 'Poke at f2', 'Looks scary, but Re2 or d4 deals with it.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 Nbd2', 'The knight starts its trip',
  ['O-O', 'Castle', 'Natural.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 h3 O-O Re1', 'The main tabiya',
  ['h6', 'Stop Bg5 and Ng5', 'A common solid reply.'],
  ['Be6', 'Offer a bishop trade', 'Neutralizes the bishop on b3.'],
  ['Nh5', 'Head for f4', 'Black looks for kingside activity.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 h3 O-O Re1 h6', 'Continue the plan',
  ['Nbd2', 'Knight tour', 'Next comes Nf1 and then Ng3 or Ne3.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 h3 O-O Re1 h6 Nbd2', 'Black completes development',
  ['Re8', 'Support e5', 'Prepares Be6 or a later d5.'],
  ['Be6', 'Challenge b3', 'Trades the strong Italian bishop.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 h3 O-O Re1 h6 Nbd2 Re8', 'Almost there',
  ['Nf1', 'Second step', 'The knight goes to g3 or e3 and eyes f5 and d5.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 h3 O-O Re1 h6 Nbd2 Re8 Nf1', 'Black offers a trade',
  ['Be6', 'Challenge b3', 'Black wants to remove White’s best minor piece.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 h3 O-O Re1 h6 Nbd2 Re8 Nf1 Be6', 'End of the main line',
  ['Bc2', 'Keep the bishop', 'Avoids the trade and supports a later d4.'],
  ['Ng3', 'Finish the tour', 'The knight arrives and looks at f5.'],
  ['Bxe6', 'Trade', 'Simple. White can follow with b4 and d4.']);
quiet('d3 Nf6 c3 d6 O-O a6 Bb3 Ba7 h3 O-O Re1 Be6', 'Bishops face off',
  ['Nbd2', 'Let Black decide', 'If Black takes on b3, the knight or queen or a-pawn can recapture.'],
  ['Bc2', 'Avoid the trade', 'Saves the bishop for a later attack.']);
quiet('d3 Nf6 c3 d6 O-O a5 h3', 'White waits',
  ['O-O', 'Castle', 'Natural.']);
quiet('d3 Nf6 c3 d6 O-O a5 Re1 O-O h3', 'Both sides are developed',
  ['h6', 'Stop Bg5', 'A useful waiting move.'],
  ['Be6', 'Offer a trade', 'Challenges the c4 bishop.']);
quiet('d3 Nf6 c3 d6 O-O a5 Re1 O-O Nbd2', 'Knight tour',
  ['Be6', 'Offer a trade', 'Challenges the c4 bishop.'],
  ['Ng4', 'Poke at f2', 'White answers Re2 and then h3.']);

quiet('Nc3', 'Italian Four Knights move order',
  ['Nf6', 'Develop', 'Reaches the Italian Four Knights.'],
  ['d6', 'Support e5', 'Solid.']);
quiet('d3 Nf6 Nc3', 'Italian Four Knights',
  ['d6', 'Support e5', 'The natural reply.'],
  ['O-O', 'Castle', 'Allows Bg5 with an unpleasant pin.'],
  ['h6', 'Stop Bg5', 'Prevents the pin.']);
quiet('d3 Nf6 Nc3 d6', 'Two typical ideas',
  ['Na4', 'Hunt the bishop', 'Trades a knight for the strong c5 bishop.'],
  ['Bg5', 'Pin the knight', 'Prepares Nd5 to pile up on f6.'],
  ['h3', 'Stop the pin', 'Prevents Bg4.']);
quiet('d3 Nf6 Nc3 d6 Bg5', 'Break the pin or suffer',
  ['h6', 'Question the bishop', 'Forces White to decide.'],
  ['Na5', 'Trade the c4 bishop', 'Removes a key attacker.']);
quiet('d3 Nf6 Nc3 d6 Na4', 'White wants the bishop',
  ['Bb6', 'Allow the trade', 'After Nxb6 axb6 Black gets an open a-file.']);
quiet('Nc3 Nf6 O-O', 'Both sides develop',
  ['d6', 'Support e5', 'Solid.'],
  ['O-O', 'Castle', 'Natural.']);

// ---------------------------------------------------------------------------
// Evans Gambit
// ---------------------------------------------------------------------------
const evans = section(`${GIUOCO} b4`, 'C52', 'Evans Gambit');
evans('Bxb4 c3 Bc5', 'Bishop back to c5',
  ['d4', 'Hit it again', 'White gains another move and takes the center.']);
evans('Bxb4 c3 Bc5 d4', 'Black must release the center',
  ['exd4', 'Trade', 'The natural reply to an attacked bishop and pawn.'],
  ['Bb6', 'Retreat', 'White then takes on e5 and gets the pawn back.']);
evans('Bxb4 c3 Bc5 d4 exd4', 'Develop or recapture?',
  ['O-O', 'Castle', 'Speed first. The d4 pawn can wait.'],
  ['cxd4', 'Recapture', 'Builds the full center right away.']);
evans('Bxb4 c3 Bc5 d4 exd4 O-O', 'Black is behind in development',
  ['d6', 'Sensible development', 'Opens the c8 bishop and controls e5.']);
evans('Bxb4 c3 Bc5 d4 exd4 O-O d6', 'Take the center',
  ['cxd4', 'Recapture with tempo', 'Hits the c5 bishop again.']);
evans('Bxb4 c3 Bc5 d4 exd4 O-O d6 cxd4', 'The bishop retreats',
  ['Bb6', 'Retreat', 'The "normal position" of the old Evans Gambit.']);
evans('Bxb4 c3 Bc5 d4 exd4 O-O d6 cxd4 Bb6 Nc3', 'White has a big center for a pawn',
  ['Na5', 'Hit the bishop', 'Tries to trade White’s best attacking piece.'],
  ['Nf6', 'Develop', 'Natural, but e5 will come quickly.'],
  ['Bg4', 'Pin', 'Adds pressure to d4.']);
evans('Bxb4 c3 Ba5 O-O', 'White castles before d4',
  ['Nf6', 'Hit e4', 'Active development.'],
  ['d6', 'Support e5', 'Solid and popular.']);
evans('Bxb4 c3 Ba5 O-O Nf6', 'Open the center',
  ['d4', 'Strike', 'White wants open lines while Black’s king is still on e8.']);
evans('Bxb4 c3 Ba5 O-O d6', 'Open the center',
  ['d4', 'Strike', 'Hits e5 and prepares Qb3.']);
evans('Bxb4 c3 Ba5 d4 d6', 'The solid defense',
  ['Qb3', 'Attack f7', 'The queen joins the bishop against f7.']);
evans('Bxb4 c3 Ba5 d4 d6 Qb3', 'f7 needs a guard',
  ['Qd7', 'Guard f7', 'Awkward for the c8 bishop, but it holds.']);
evans('Bxb4 c3 Ba5 d4 d6 Qb3 Qd7', 'Regain the pawn or keep pressure',
  ['dxe5', 'Open lines', 'Wins the pawn back or opens the center further.'],
  ['Nbd2', 'Develop', 'Keeps all the tension.']);
evans('Bxb4 c3 Ba5 d4 exd4 O-O dxc3 Qb3', 'Two pawns down, huge activity',
  ['Qf6', 'Active defense', 'Guards f7 and eyes the queenside.'],
  ['Qe7', 'Passive defense', 'Guards f7 but blocks Black’s own king.']);
evans('Bxb4 c3 Ba5 d4 exd4 O-O dxc3 Qb3 Qf6', 'Gain time on the queen',
  ['e5', 'Chase the queen', 'The knight on f3 protects this pawn.']);
evans('Bxb4 c3 Ba5 d4 exd4 O-O dxc3 Qb3 Qf6 e5', 'The queen moves again',
  ['Qg6', 'Keep f7 covered', 'The only square that still guards f7 comfortably.']);
evans('Bxb4 c3 Ba5 d4 exd4 O-O dxc3 Qb3 Qf6 e5 Qg6', 'Bring everyone in',
  ['Nxc3', 'Recapture and develop', 'Wins one pawn back and develops with speed.']);
evans('Bxb4 c3 Ba5 d4 exd4 O-O Nge7 cxd4', 'White has the full center',
  ['d5', 'Hit back', 'Black returns a pawn to free the pieces.']);
evans('Bxb4 c3 Ba5 d4 exd4 O-O Nge7 Ng5', 'f7 is attacked twice',
  ['d5', 'Block the diagonal', 'The only good way to protect f7.']);
evans('Bxb4 c3 Ba5 d4 exd4 O-O Bb6 cxd4', 'Classic Evans center',
  ['d6', 'Develop', 'Stops e5 for now and frees the c8 bishop.']);
evans('Bxb4 c3 Be7 d4', 'Black heads for a safer setup',
  ['Na5', 'Hit the bishop', 'Black’s main idea: gain time on c4.']);
evans('Bxb4 c3 Be7 d4 Na5 Be2', 'White keeps the bishop',
  ['exd4', 'Trade', 'Reduces White’s center.']);
evans('Bxb4 c3 Be7 d4 Na5 Be2 exd4', 'Recapture with a threat',
  ['Qxd4', 'Hit a5 and g7', 'The queen attacks the loose knight and the g7 pawn.']);
evans('Bxb4 c3 Bd6 d4', 'Black guards e5 with the bishop',
  ['Nf6', 'Develop', 'Black accepts an ugly bishop to keep the pawn.']);
evans('Bxb4 c3 Bd6 d4 Nf6', 'White develops freely',
  ['O-O', 'Castle', 'White has the center and faster development for the pawn.']);
evans('Bb6 a4', 'White threatens a5',
  ['a6', 'Make room', 'Gives the bishop a7 so it is not trapped.'],
  ['a5', 'Block', 'Stops a5 but allows b5.']);
evans('Bb6 b5', 'Chase the knight',
  ['Na5', 'Hit the bishop', 'The knight attacks c4, though it can get stuck on the edge.']);
evans('Bb6 a4 a6 Nc3', 'Both sides develop',
  ['Nf6', 'Develop', 'Allows Nd5, which White usually plays.']);
evans('Bb6 a4 a6 O-O', 'Both sides develop',
  ['d6', 'Support e5', 'Solid.'],
  ['Nf6', 'Develop', 'Hits e4.']);

// ---------------------------------------------------------------------------
// Two Knights: 4.Ng5
// ---------------------------------------------------------------------------
const ng5 = section(`${TWO_KNIGHTS} Ng5`, 'C57', 'Two Knights: Knight Attack');
ng5('Nxe4', 'Black ignores the threat to f7',
  ['Bxf7+', 'Take f7 with check', 'The clean choice. The king moves and White keeps a strong attack.']);
ng5('Nxe4 Bxf7+', 'Only one move',
  ['Ke7', 'Forced', 'The g5 knight protects f7, so the king cannot take.']);
ng5('Nxe4 Bxf7+ Ke7', 'Open the center',
  ['d4', 'Open lines', 'Clears the way for the c1 bishop while the king sits on e7.'],
  ['d3', 'Kick the knight', 'Simple: the e4 knight must move.']);
ng5('d5 exd5 Na5 Bb5+', 'Black must block',
  ['c6', 'Main line', 'Offers a pawn to gain time and open lines.'],
  ['Bd7', 'Quiet block', 'Safer looking, but Black simply stays a pawn down.']);
ng5('d5 exd5 Na5 Bb5+ Bd7', 'Hold the extra pawn',
  ['Qe2', 'Pressure e5', 'Attacks the e5 pawn along the file.']);
ng5('d5 exd5 Na5 Bb5+ c6', 'Take the pawn',
  ['dxc6', 'Win a pawn', 'White collects the pawn and keeps the bishop attacked for only a moment.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6', 'Recapture',
  ['bxc6', 'Hit the bishop', 'Opens the b-file and gains time.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Bd3', 'The modern retreat',
  ['Nd5', 'Centralize', 'Uncovers the queen’s attack on the g5 knight.'],
  ['Be7', 'Develop', 'Prepares to castle.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Bd3 Nd5', 'The g5 knight is attacked',
  ['Nf3', 'Retreat and hit e5', 'Safe, and it attacks the e5 pawn.'],
  ['h4', 'Support g5', 'Keeps the knight aggressive.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Qf3', 'White pins c6',
  ['Rb8', 'Hit the bishop', 'Develops the rook with a threat.'],
  ['h6', 'Kick the knight', 'Asks the question immediately.'],
  ['Be7', 'Develop', 'Lets White take c6 for quick development.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3', 'Black gains more time',
  ['e4', 'Kick the knight again', 'Black’s compensation is space and speed.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5', 'A strong central knight',
  ['Bd6', 'Challenge it', 'Attacks the e5 knight and develops.'],
  ['Bc5', 'Aim at f2', 'More aggressive.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5 Bd6', 'Support the knight',
  ['d4', 'Support e5', 'Gives the knight a firm base.'],
  ['f4', 'Support e5', 'Holds the knight but loosens White’s king.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5 Bd6 d4', 'Black takes en passant',
  ['exd3', 'En passant', 'Opens the position for Black’s pieces.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5 Bd6 d4 exd3', 'Recapture',
  ['Nxd3', 'Recapture', 'White is a pawn up and needs to finish development.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5 Bd6 d4 exd3 Nxd3', 'Pawn against activity',
  ['Qc7', 'Aim at h2', 'Lines up queen and bishop toward the king.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nh3', 'Steinitz’s retreat',
  ['Bc5', 'Develop', 'Natural and active.'],
  ['Bxh3', 'Break the pawns', 'Wrecks the kingside structure but gives up the bishop pair.']);
ng5('d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nh3 Bc5', 'Castle calmly',
  ['O-O', 'Castle', 'Safe enough, since taking on h3 costs Black a good bishop.'],
  ['d3', 'Open the c1 bishop', 'Protects h3 indirectly and develops.']);
ng5('d5 exd5 Na5 d3', 'White keeps the bishop on c4',
  ['h6', 'Kick the knight', 'Gains time first.']);
ng5('d5 exd5 Na5 d3 h6', 'Retreat',
  ['Nf3', 'Retreat', 'Attacks e5 on the way back.']);
ng5('d5 exd5 Na5 d3 h6 Nf3', 'Black pushes',
  ['e4', 'Kick again', 'Black gets fast development for the pawn.']);
ng5('d5 exd5 Na5 d3 h6 Nf3 e4', 'Pin the pawn',
  ['Qe2', 'Pin e4', 'The e-pawn cannot safely take while the king stands behind it.']);
ng5('d5 exd5 Nd4', 'Fritz Variation',
  ['c3', 'Kick the knight', 'The critical test of 5...Nd4.'],
  ['d6', 'Open lines', 'Gives the pawn back to disturb Black’s structure.']);
ng5('d5 exd5 Nd4 c3', 'Black’s key idea',
  ['b5', 'Counter-attack', 'Hits the bishop rather than saving the knight.']);
ng5('d5 exd5 Nd4 c3 b5', 'An odd-looking best move',
  ['Bf1', 'Back home', 'Strange but strong: g2 stays protected and both black pieces hang.']);
ng5('d5 exd5 Nd4 c3 b5 Bf1', 'Black counts pieces',
  ['Nxd5', 'Recapture', 'Attacks the g5 knight through the queen.']);
ng5('d5 exd5 Nd4 c3 b5 Bf1 Nxd5', 'Choose carefully',
  ['Ne4', 'Safe and strong', 'Moves out of danger and keeps d4 attacked.'],
  ['cxd4', 'Take the knight', 'Sharp: Black gets Qxg5 and activity.']);
ng5('d5 exd5 Nd4 d6', 'White returns the pawn',
  ['Qxd6', 'Recapture', 'Black must also watch f7.']);
ng5('d5 exd5 Nd4 d6 Qxd6', 'Do not rush on f7',
  ['d3', 'Protect the knight', 'Calm and best. Taking on f7 with the knight at once runs into Qc6, hitting g2 and c4.'],
  ['Bxf7+', 'Check on f7', 'Wins the pawn and moves the king, but Black gets activity.']);
ng5('d5 exd5 b5 Bf1', 'Ulvestad’s critical test',
  ['Nd4', 'Fritz-style', 'Transposes to the Fritz after c3.'],
  ['Nxd5', 'Recapture', 'Allows Bxb5 with pressure on c6.'],
  ['Qxd5', 'Recapture with the queen', 'Loses time after Nc3.']);
ng5('d5 exd5 b5 Bf1 Nxd5', 'Take b5',
  ['Bxb5', 'Pin the knight', 'Wins a pawn and pins c6.']);
ng5('d5 exd5 b5 Bxb5', 'Black gets the d5 pawn',
  ['Qxd5', 'Double attack', 'Hits g2 and b5 together.']);
ng5('d5 exd5 Nxd5 d4 exd4', 'White castles with a threat',
  ['O-O', 'Prepare Re1', 'The e-file opens straight at Black’s king.']);
ng5('d5 exd5 Nxd5 d4', 'Black must choose a capture',
  ['Nxd4', 'Take with the knight', 'The toughest defense. White continues c3 to chase it.']);
ng5('d5 exd5 Nxd5 d4 Nxd4', 'Chase the knight',
  ['c3', 'Kick the knight', 'The d4 knight must move and White’s attack on f7 continues.']);
ng5('d5 exd5 Nxd5 d4 Bb4+', 'Block with tempo',
  ['c3', 'Block', 'Hits the bishop and keeps every threat.']);
ng5('d5 exd5 Nxd5 d4 exd4 O-O Be7', 'Now the sacrifice is strong',
  ['Nxf7', 'Sacrifice on f7', 'With lines open, the king has nowhere to hide.']);
ng5('d5 exd5 Nxd5 d4 exd4 O-O Be7 Nxf7', 'Forced',
  ['Kxf7', 'Take', 'Otherwise the queen and rook are forked.']);
ng5('d5 exd5 Nxd5 d4 exd4 O-O Be7 Nxf7 Kxf7', 'Continue the hunt',
  ['Qf3+', 'Check and hit d5', 'Queen and bishop both attack the d5 knight.'],
  ['Qh5+', 'Check from h5', 'Also hits d5.']);
ng5('d5 exd5 Nxd5 d4 exd4 O-O Be6', 'Pin on the e-file',
  ['Re1', 'Pin the bishop', 'The rook attacks e6 with the king behind it.'],
  ['Nxe6', 'Trade', 'Removes a defender and exposes the king.']);
ng5('d5 exd5 Nxd5 d4 exd4 O-O Be6 Re1', 'Black defends e6',
  ['Qd7', 'Guard e6', 'Prepares to castle queenside, but there is no time.']);
ng5('d5 exd5 Nxd5 d4 exd4 O-O Be6 Re1 Qd7', 'Break through',
  ['Nxf7', 'Remove a defender', 'After Kxf7, Qf3+ hits the king and the pinned d5 knight.']);
ng5('d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Kg8', 'Black runs back',
  ['Bxd5+', 'Take with check', 'White wins the piece back and the king is boxed in.']);
ng5('d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Kg8 Bxd5+', 'Only a block',
  ['Qxd5', 'Give up the queen', 'Forced. Anything else allows mate on f7.']);
ng5('d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Kg8 Bxd5+ Qxd5', 'Collect the queen',
  ['Qxd5+', 'Take the queen', 'White is winning easily.']);
ng5('d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nce7', 'Black holds d5',
  ['d4', 'Open more lines', 'Brings the c1 bishop into the attack.'],
  ['O-O', 'Bring the rook', 'The rook will come to e1.']);
ng5('d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nce7 d4', 'Black shores up d5',
  ['c6', 'Support d5', 'Solid, but the king is still on e6.']);
ng5('d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nce7 d4 c6', 'Keep adding attackers',
  ['dxe5', 'Open the d-file', 'Removes the pawn that shields the king and prepares a rook on d1.'],
  ['Bg5', 'Attack e7', 'Also strong. It hits a knight that defends d5.']);
ng5('d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nb4 Qe4', 'White piles on d5',
  ['c6', 'Support d5', 'Also stops the king from being hunted on the c-file.']);
ng5('d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nb4 Qe4 c6', 'Kick the defender',
  ['a3', 'Attack the b4 knight', 'If it leaves, d5 loses a guard.'],
  ['d4', 'Open the center', 'Attacks the e5 pawn next to Black’s king.']);
ng5('d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nb4 O-O', 'Ignore the fork on c2',
  ['c6', 'Support d5', 'Safer than grabbing on c2.'],
  ['Nxc2', 'Greedy', 'Loses control of d5.']);

// Traxler
const traxler = section(`${TWO_KNIGHTS} Ng5 Bc5`, 'C57', 'Traxler Counterattack');
traxler('Bxf7+ Ke7 Bb3', 'Safe bishop, extra pawn',
  ['Rf8', 'Attack f2', 'Black uses the open f-file.']);
traxler('Bxf7+ Ke7 Bd5', 'Bishop in the center',
  ['Rf8', 'Attack f2', 'Black uses the open f-file.'],
  ['Qe8', 'Head for g6', 'The queen aims at the g5 knight.']);
traxler('Bxf7+ Ke7 Bb3 Rf8', 'Do not get greedy',
  ['O-O', 'Castle', 'Covers f2. White is simply a pawn up.'],
  ['d3', 'Protect and develop', 'Supports e4 and g5.']);
traxler('Nxf7', 'White takes the bait',
  ['Bxf2+', 'The whole point', 'Drags White’s king into the open before saving the queen.']);
traxler('Nxf7 Bxf2+ Kf1', 'White declines',
  ['Qe7', 'Save the queen', 'Black keeps a dangerous attack.']);
traxler('Nxf7 Bxf2+ Kf1 Qe7', 'Take the rook',
  ['Nxh8', 'Take the rook', 'White is far ahead in material but must defend accurately.']);
traxler('Nxf7 Bxf2+ Kxf2', 'Black continues',
  ['Nxe4+', 'Check', 'Opens the way for Qh4.']);
traxler('Nxf7 Bxf2+ Kxf2 Nxe4+ Kg1', 'The queen joins in',
  ['Qh4', 'Threaten mate on f2', 'Black attacks with everything.']);
traxler('Nxf7 Bxf2+ Kxf2 Nxe4+ Kg1 Qh4', 'One good defense',
  ['g3', 'Block', 'Stops the mate on f2 and hits the queen.']);
traxler('d4', 'White declines the bait',
  ['d5', 'Hit back', 'Blocks the bishop and attacks it.'],
  ['exd4', 'Take', 'Allows White to take f7 on better terms.']);

// ---------------------------------------------------------------------------
// Two Knights: 4.d3, 4.d4, 4.Nc3, 4.O-O
// ---------------------------------------------------------------------------
const tkQuiet = section(`${TWO_KNIGHTS} d3`, 'C55', 'Two Knights: Quiet 4.d3');
tkQuiet('Be7 O-O', 'Both sides castle',
  ['O-O', 'Castle', 'Black’s king is safe and d5 or d6 comes next.'],
  ['d6', 'Support e5', 'Very solid.']);
tkQuiet('Be7 O-O O-O', 'Now improve',
  ['Re1', 'Support e4', 'Prepares c3 and the knight tour.'],
  ['c3', 'Support d4', 'The usual Italian pawn move.'],
  ['a4', 'Queenside space', 'Gives the bishop a2 and stops b5.']);
tkQuiet('Be7 Bb3', 'White avoids Na5',
  ['O-O', 'Castle', 'Natural.'],
  ['d5', 'Strike', 'Possible now that the bishop has moved.']);
tkQuiet('h6', 'Black stops Ng5',
  ['O-O', 'Castle', 'Black spent a move, so White develops.'],
  ['c3', 'Prepare d4', 'The usual plan.']);

const tkOpen = section(`${TWO_KNIGHTS} d4`, 'C55', 'Two Knights: Open 4.d4');
tkOpen('exd4', 'Speed over pawns',
  ['O-O', 'Castle', 'Gives up a pawn for a rook on the e-file.'],
  ['e5', 'Push', 'Leads to the main line with d5 and Bb5.'],
  ['Ng5', 'Attack f7', 'Black answers d5 comfortably.']);
tkOpen('exd4 e5', 'The f6 knight is attacked',
  ['d5', 'Counter-attack', 'The key move: hit the bishop instead of running.'],
  ['Ng4', 'Sidestep', 'Attacks e5 but the knight is loose.']);
tkOpen('exd4 e5 d5', 'Save the bishop with a pin',
  ['Bb5', 'Pin the knight', 'The bishop leaves c4 and pins c6.']);
tkOpen('exd4 e5 d5 Bb5', 'The knight finds e4',
  ['Ne4', 'Centralize', 'Black’s most active square.']);
tkOpen('exd4 e5 d5 Bb5 Ne4', 'Win the pawn back',
  ['Nxd4', 'Recapture', 'Attacks c6 a second time.']);
tkOpen('exd4 e5 d5 Bb5 Ne4 Nxd4', 'Black defends c6',
  ['Bd7', 'Break the pin', 'Solid.'],
  ['Bc5', 'Counter-attack', 'Ignores c6 and aims at f2.']);
tkOpen('exd4 e5 d5 Bb5 Ne4 Nxd4 Bd7', 'Trade and castle',
  ['Bxc6', 'Trade', 'Gives Black doubled pawns and settles the center.'],
  ['O-O', 'Castle', 'Natural.']);
tkOpen('exd4 O-O Nxe4 Re1', 'Black must hold e4',
  ['d5', 'Support the knight', 'The only good way to keep the piece.']);
tkOpen('exd4 O-O Nxe4 Re1 d5 Bxd5', 'A temporary sacrifice',
  ['Qxd5', 'Take the bishop', 'Black has nothing better.']);
tkOpen('exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5', 'The point',
  ['Nc3', 'Use both pins', 'The d4 pawn is pinned to the queen and the e4 knight is pinned to the king.']);
tkOpen('exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3', 'The queen steps away',
  ['Qa5', 'Main line', 'Keeps an eye on the queenside.'],
  ['Qh5', 'Kingside', 'Offers a queen trade.']);
tkOpen('exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qa5', 'Win the piece back',
  ['Nxe4', 'Recapture', 'White has the piece back and Black’s king is still in the center.']);
tkOpen('exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qa5 Nxe4', 'Block the file',
  ['Be6', 'Block', 'Shields the king and develops.']);
tkOpen('exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qa5 Nxe4 Be6', 'Keep the initiative',
  ['Neg5', 'Attack e6', 'Hits the bishop that shields the king.'],
  ['Bd2', 'Chase the queen', 'Develops with a threat.']);
tkOpen('exd4 O-O Bc5 e5', 'Max Lange Attack',
  ['d5', 'Counter-attack', 'Hits the bishop and holds the center.'],
  ['Ng4', 'Sidestep', 'A solid alternative.']);
tkOpen('exd4 O-O Bc5 e5 Ng4', 'Keep the pressure',
  ['Bf4', 'Support e5', 'Develops a piece and protects the e5 pawn.'],
  ['c3', 'Open more lines', 'Offers a second pawn for quick development.']);
tkOpen('exd4 O-O Bc5 e5 d5 exf6', 'Both sides take pieces',
  ['dxc4', 'Take the bishop', 'Material is level, but Black’s king is stuck.']);
tkOpen('exd4 O-O Bc5 e5 d5 exf6 dxc4', 'Use the open file',
  ['Re1+', 'Check', 'The rook lands on the open e-file with check.']);
tkOpen('exd4 O-O Bc5 e5 d5 exf6 dxc4 Re1+ Be6', 'Attack the blocker',
  ['Ng5', 'Hit e6', 'Threatens to win the bishop that shields the king.']);
tkOpen('exd4 O-O Bc5 e5 d5 exf6 dxc4 Re1+ Be6 Ng5', 'Black’s only good defense',
  ['Qd5', 'Guard e6', 'Black must not take f6: that loses a bishop to a queen check.']);
tkOpen('exd4 O-O Bc5 e5 d5 exf6 dxc4 Re1+ Be6 Ng5 Qd5', 'Gain time on the queen',
  ['Nc3', 'Hit the queen', 'The d4 pawn is pinned to the queen on d5, so the knight is safe.']);

const tkOther = section(TWO_KNIGHTS, 'C55', 'Two Knights Defense');
tkOther('Nc3', 'Watch for the fork trick',
  ['Nxe4', 'The fork trick', 'Gives a knight for a moment because d5 forks bishop and knight.'],
  ['Bc5', 'Develop', 'Back to the Italian Four Knights.']);
tkOther('Nc3 Nxe4', 'Take it',
  ['Nxe4', 'Accept', 'Black will win the piece back with d5.'],
  ['O-O', 'Ignore it', 'Speculative: White plays for development.']);
tkOther('Nc3 Nxe4 Nxe4', 'The fork',
  ['d5', 'Fork', 'A pawn attacks the bishop and the knight at once.']);
tkOther('Nc3 Nxe4 Nxe4 d5', 'Give the piece back well',
  ['Bd3', 'Cover e4', 'Saves the bishop, and it recaptures on e4.']);
tkOther('Nc3 Nxe4 Nxe4 d5 Bd3', 'Black regains the piece',
  ['dxe4', 'Take back', 'Material is level again.']);
tkOther('Nc3 Nxe4 Nxe4 d5 Bd3 dxe4', 'Recapture',
  ['Bxe4', 'Recapture', 'White has active pieces and Black has a healthy center.']);
tkOther('Nc3 Nxe4 Nxe4 d5 Bd3 dxe4 Bxe4', 'Equal game',
  ['Bd6', 'Develop', 'Protects e5 and prepares to castle.']);
tkOther('O-O', 'White offers e4',
  ['Nxe4', 'Take it', 'The principled reply.'],
  ['Bc5', 'Develop', 'Reaches a normal Italian.']);
tkOther('O-O Nxe4', 'Play fast',
  ['Nc3', 'Boden-Kieseritzky', 'Offers a pawn for open lines.'],
  ['d4', 'Open the center', 'Another way to use the lead in development.']);
tkOther('O-O Nxe4 Nc3', 'Trade or retreat?',
  ['Nxc3', 'Trade', 'Wins a pawn but helps White develop.'],
  ['Nf6', 'Retreat', 'Safe and calm.']);
tkOther('O-O Nxe4 Nc3 Nxc3', 'Recapture toward the open files',
  ['dxc3', 'Open lines', 'Frees the queen and the c1 bishop at once.']);

// ---------------------------------------------------------------------------
// Other third moves for Black
// ---------------------------------------------------------------------------
const hungarian = section(`${ITALIAN} Be7`, 'C50', 'Hungarian Defense');
hungarian('d4', 'White takes the center',
  ['d6', 'Hold e5', 'The main reply. Black stays solid but cramped.'],
  ['exd4', 'Trade', 'Gives White free development.']);
hungarian('d4 exd4', 'Recapture or gambit',
  ['Nxd4', 'Recapture', 'Simple and strong. White has more space.'],
  ['O-O', 'Castle', 'Leaves the pawn for a moment and develops.']);
hungarian('c3', 'Slow build',
  ['Nf6', 'Hit e4', 'Black develops with a threat.']);
hungarian('c3 Nf6', 'e4 is attacked',
  ['d3', 'Guard e4', 'Solid.'],
  ['d4', 'Strike', 'More ambitious.']);
hungarian('d4 d6 dxe5', 'White trades',
  ['dxe5', 'Recapture', 'Allows a queen trade that costs Black castling.'],
  ['Nxe5', 'Recapture with the knight', 'Avoids the queen trade.']);
hungarian('d4 d6 d5', 'White closes the center',
  ['Nb8', 'Regroup', 'The knight goes home and may come out to d7.'],
  ['Na5', 'Hit the bishop', 'Attacks c4, but the knight can be stuck on the edge.']);
hungarian('d4 d6 Nc3', 'White develops',
  ['Nf6', 'Develop', 'Prepares to castle.']);
hungarian('d4 d6 Nc3 Nf6', 'More space for White',
  ['O-O', 'Castle', 'Finish development and keep the space advantage.'],
  ['h3', 'Stop Bg4', 'Protects the d4 pawn’s defender from a pin.']);

const blackburne = section(`${ITALIAN} Nd4`, 'C50', 'Blackburne Shilling Trap');
blackburne('Nxd4', 'Black must recapture',
  ['exd4', 'Recapture', 'Black has lost time and has doubled d-pawns.']);
blackburne('c3', 'White kicks the knight',
  ['Nxf3+', 'Trade', 'The knight has moved three times to be swapped off.']);
blackburne('c3 Nxf3+', 'Recapture',
  ['Qxf3', 'Recapture and hit f7', 'The queen joins the bishop against f7.']);
blackburne('c3 Nxf3+ Qxf3', 'Black guards f7',
  ['Nf6', 'Develop and block', 'Closes the f-file.'],
  ['Qf6', 'Offer a trade', 'Also guards f7.']);
blackburne('Nxd4 exd4 O-O', 'White is ahead',
  ['Nf6', 'Develop', 'Attacks e4. White answers Re1 or e5.'],
  ['c6', 'Prepare d5', 'Black tries to gain time on the c4 bishop.'],
  ['d6', 'Control e5', 'Solid, but Black is behind in development.'],
  ['Bc5', 'Guard d4', 'Natural and wrong: the bishop is loose on c5 and White has a trick.']);
blackburne('Nxd4 exd4 O-O Nf6', 'Use the lead',
  ['Re1', 'Guard e4', 'Protects the pawn and renews the threat to push e5.'],
  ['d3', 'Solid', 'Holds e4 calmly and opens the c1 bishop.'],
  ['e5', 'Kick the knight', 'Gains space, though Black can answer d5 and hit the bishop.']);
blackburne('Nxd4 exd4 O-O Bc5', 'Black walked into a trick',
  ['Bxf7+', 'Pull the king out', 'After Kxf7, Qh5+ checks the king and attacks the loose bishop on c5.']);
blackburne('Nxd4 exd4 O-O Bc5 Bxf7+', 'The king takes',
  ['Kxf7', 'Take', 'Otherwise White is simply a pawn up.']);
blackburne('Nxd4 exd4 O-O Bc5 Bxf7+ Kxf7', 'Win the piece back',
  ['Qh5+', 'Check and hit c5', 'White wins the c5 bishop next and is a pawn ahead with the safer king.']);
blackburne('Nxd4 exd4 c3', 'Challenge d4',
  ['Nf6', 'Develop', 'Hits e4 instead of clinging to the d4 pawn.'],
  ['dxc3', 'Take', 'Helps White develop with Nxc3.'],
  ['Bc5', 'Hold d4', 'Looks natural but the bishop is loose, and White can use that.']);

const rousseau = section(`${ITALIAN} f5`, 'C50', 'Rousseau Gambit');
rousseau('d3', 'White keeps it calm',
  ['Nf6', 'Develop', 'Supports the attack on e4.']);
rousseau('d3 Nf6', 'Castle and enjoy the weak diagonal',
  ['O-O', 'Castle', 'Black cannot castle easily, because the c4 bishop controls g8.'],
  ['Nc3', 'Develop', 'Adds another guard to e4.'],
  ['Ng5', 'Jump at f7', 'Tempting, with ideas on f7.']);
rousseau('d4', 'White opens the center',
  ['fxe4', 'Take e4', 'Leads to sharp play.'],
  ['exd4', 'Take d4', 'White can push or develop with tempo.']);
rousseau('d4 fxe4 Nxe5', 'White threatens Qh5+',
  ['d5', 'Block', 'Black’s best try to survive.'],
  ['Nxe5', 'Trade', 'Runs into a queen check on h5 or a simple recapture.']);
rousseau('d4 fxe4 Nxe5 d5', 'Pin the knight',
  ['Bb5', 'Pin c6', 'Three attackers look at c6 and h5.']);

const semi = section(`${ITALIAN} d6`, 'C50', 'Semi-Italian (Paris Defense)');
semi('c3', 'Prepare d4',
  ['Nf6', 'Hit e4', 'Develops with a threat.'],
  ['Bg4', 'Pin', 'Loosens b7 and f7 if White plays Qb3.']);
semi('c3 Nf6', 'e4 is attacked',
  ['Ng5', 'Hit f7', 'Works better than usual: Black needs a second move with the d-pawn to block the bishop.'],
  ['d3', 'Guard e4', 'Solid and simple.']);
semi('c3 Bg4', 'Black left the queenside',
  ['Qb3', 'Hit f7 and b7', 'One queen move makes two threats.'],
  ['d4', 'Take the center', 'Simple and good.']);
semi('d4', 'Black decides about the center',
  ['exd4', 'Trade', 'White gets a freer game.'],
  ['Bg4', 'Pin', 'Adds pressure on d4.']);
semi('d4 exd4', 'Recapture',
  ['Nxd4', 'Recapture', 'White has more space and easy development.'],
  ['c3', 'Gambit', 'Offers a pawn for speed.']);
semi('d4 Bg4', 'Resolve the tension',
  ['h3', 'Question the bishop', 'Bishop must take or retreat.'],
  ['c3', 'Support d4', 'Keeps the strong center.'],
  ['dxe5', 'Trade', 'Opens the d-file and frees White’s pieces.']);
semi('O-O', 'White castles',
  ['Be7', 'Develop', 'Covers g5 and prepares Nf6 and castling.'],
  ['Bg4', 'Pin', 'Common at beginner level.'],
  ['Nf6', 'Develop', 'Hits e4 but allows Ng5 with pressure on f7.']);
semi('O-O Nf6', 'f7 is weak again',
  ['Ng5', 'Hit f7', 'Black must spend a second move on the d-pawn to block the c4 bishop.'],
  ['d4', 'Take the center', 'Simple and good if you prefer a calmer game.']);
semi('O-O Be7', 'White has a free hand',
  ['d4', 'Take the center', 'Black is solid but passive, so claim space.'],
  ['c3', 'Prepare d4', 'The steady version of the same plan.']);
semi('O-O Bg4', 'Deal with the pin',
  ['h3', 'Question the bishop', 'If it retreats to h5, White gains more time.'],
  ['c3', 'Prepare d4', 'Builds the center while Black has no attack yet.']);
semi('Nc3', 'A trap is ready',
  ['Na5', 'Hit the bishop', 'Black trades the strong c4 bishop for a knight.'],
  ['Be7', 'Develop', 'Covers g5.'],
  ['Bg4', 'Pin', 'Common, and it allows a famous trick.'],
  ['Nf6', 'Develop', 'Allows Ng5 with pressure on f7.']);
semi('Nc3 Na5', 'Keep or trade the bishop',
  ['Be2', 'Keep the bishop', 'The a5 knight is left out of play.'],
  ['Bb3', 'Allow the trade', 'After Nxb3 axb3 the a1 rook gets an open file.']);
semi('Nc3 Bg4', 'Set up Légal’s Mate',
  ['h3', 'Ask the question', 'If the bishop goes to h5, White has a famous shot.']);
semi('Nc3 Bg4 h3', 'Black decides',
  ['Bxf3', 'Trade', 'The safest answer.'],
  ['Bh5', 'Keep the pin', 'A mistake: the bishop is loose on h5.'],
  ['Be6', 'Challenge c4', 'Reasonable.']);
semi('Nc3 Bg4 h3 Bh5', 'Spot the shot',
  ['Nxe5', 'Légal’s idea', 'The pinned knight moves anyway. Black loses a pawn or gets mated.']);
semi('Nc3 Bg4 h3 Bh5 Nxe5', 'Black must not take the queen',
  ['Nxe5', 'Best try', 'White takes on h5 and stays a pawn up.'],
  ['Bxd1', 'Take the queen', 'Allows mate in two: Bxf7+ and Nd5 mate.']);
semi('Nc3 Bg4 h3 Bh5 Nxe5 Bxd1', 'Finish the game',
  ['Bxf7+', 'Check', 'Forces the king to e7.']);
semi('Nc3 Bg4 h3 Bh5 Nxe5 Bxd1 Bxf7+', 'Only move',
  ['Ke7', 'Forced', 'There is no other legal move.']);
semi('Nc3 Bg4 h3 Bh5 Nxe5 Bxd1 Bxf7+ Ke7', 'Checkmate is here',
  ['Nd5#', 'Légal’s Mate', 'Three minor pieces deliver mate. The queen was never needed.']);
semi('Nc3 Bg4 h3 Bh5 Nxe5 Nxe5', 'Collect the bishop',
  ['Qxh5', 'Take h5', 'The piece comes back with an extra pawn.']);
semi('Nc3 Bg4 h3 Bh5 Nxe5 Nxe5 Qxh5', 'Black takes c4',
  ['Nxc4', 'Take the bishop', 'Material looks level for one move.']);
semi('Nc3 Bg4 h3 Bh5 Nxe5 Nxe5 Qxh5 Nxc4', 'Fork',
  ['Qb5+', 'Check and win c4', 'Hits the king and the c4 knight. White ends a pawn up.']);

const sidelines = section(ITALIAN, 'C50', 'Italian Game: Rare Replies');
sidelines('h6', 'Black spends a move to stop Ng5',
  ['d4', 'Open the center', 'Black is behind in development, so open the game.'],
  ['c3', 'Prepare d4', 'The standard plan.'],
  ['O-O', 'Castle', 'Always useful.']);
sidelines('h6 d4', 'Black should trade',
  ['exd4', 'Trade', 'Avoids losing the e5 pawn.'],
  ['d6', 'Hold e5', 'Solid but cramped.']);
sidelines('h6 d4 exd4', 'Recapture',
  ['Nxd4', 'Recapture', 'White has space and a lead in development.'],
  ['c3', 'Gambit', 'Offers a pawn for even faster development.']);
sidelines('a6', 'A slow pawn move',
  ['c3', 'Prepare d4', 'Builds the center with no opposition.'],
  ['O-O', 'Castle', 'Always useful.'],
  ['d4', 'Open the center', 'Uses the extra tempo at once.']);
sidelines('g6', 'Black plans Bg7',
  ['d4', 'Open the center', 'Strike before the bishop reaches g7.'],
  ['c3', 'Prepare d4', 'A steady alternative.']);
sidelines('g6 d4', 'Black takes',
  ['exd4', 'Trade', 'White can recapture or gambit with c3.']);
sidelines('g6 d4 exd4', 'Recapture or go for speed',
  ['Nxd4', 'Recapture', 'White has a pleasant space advantage.'],
  ['c3', 'Gambit', 'Opens lines while g7 is still empty.']);
sidelines('Qf6', 'The queen comes out early',
  ['Nc3', 'Eye d5', 'Threatens Nd5, hitting the queen and c7.'],
  ['c3', 'Prepare d4', 'Also strong.'],
  ['O-O', 'Castle', 'Simple development.']);
sidelines('Na5', 'The knight leaves e5 unguarded',
  ['Nxe5', 'Take e5', 'The pawn lost its only defender.'],
  ['Bxf7+', 'Break the king', 'After Kxf7, Nxe5+ White gets pawns and an exposed king.'],
  ['Be2', 'Keep the bishop', 'Calm. The e5 pawn is still hanging.']);
sidelines('Nge7', 'Blocks Black’s own bishop',
  ['O-O', 'Castle', 'Natural, and White is already ahead in development.'],
  ['Nc3', 'Develop', 'Adds control of d5, the square Black needs.'],
  ['d4', 'Open the center', 'Black is clumsy, so open lines.']);

// ---------------------------------------------------------------------------
// Extra roads out of positions that openingSuggestions.ts already defines.
// Entries are merged, so only the new move is listed.
// ---------------------------------------------------------------------------
giuoco('c3 Nf6 d4 exd4 e5', 'Black decides where the knight goes',
  ['Ne4', 'Jump forward', 'Playable, but Bd5 attacks the knight at once.']);
ng5('', 'f7 is attacked twice',
  ['Nxe4', 'Grab e4', 'Ignores the threat to f7. White should take with the bishop.']);
traxler('', 'Black counter-attacks f2',
  ['d4', 'Decline', 'Blocks the bishop before taking anything.']);
tkOther('', 'Black attacks e4',
  ['O-O', 'Castle', 'Offers the e4 pawn for quick development.']);

export const ITALIAN_REPERTOIRE: RepertoireNode[] = nodes;
