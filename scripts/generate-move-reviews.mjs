/**
 * Builds src/data/generated/moveReviews.json: a Stockfish verdict for EVERY legal
 * move in every book, film checkpoint and sparring position.
 *
 * Usage:
 *   STOCKFISH_PATH="C:/path/to/stockfish.exe" npm run generate:reviews
 *
 * Positions already in the file are kept, so adding lines is quick.
 * Set FORCE=1 to analyse everything again.
 *
 * Optional: REVIEW_DEPTH (default 18), REVIEW_WORKERS (default: CPU count - 4).
 *
 * Only the resulting numbers and move sequences are shipped. Stockfish itself is
 * not bundled with the app.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/data/generated/moveReviews.json');
const ENGINE = process.env.STOCKFISH_PATH;
const DEPTH = Number(process.env.REVIEW_DEPTH ?? 18);
const WORKERS = Number(process.env.REVIEW_WORKERS ?? Math.max(1, cpus().length - 4));
const PV_PLIES = 8;

if (!ENGINE) {
  console.error('Set STOCKFISH_PATH to a Stockfish executable first.');
  process.exit(1);
}

async function loadPositions() {
  const vite = await createServer({
    root: ROOT,
    logLevel: 'error',
    server: { middlewareMode: true },
    appType: 'custom',
  });
  try {
    const { getReviewedPositions } = await vite.ssrLoadModule('/src/data/reviewedPositions.ts');
    return getReviewedPositions();
  } finally {
    await vite.close();
  }
}

function startEngine() {
  const proc = spawn(ENGINE, [], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: proc.stdout });
  let onLine = () => {};
  lines.on('line', (line) => onLine(line));
  const send = (cmd) => proc.stdin.write(`${cmd}\n`);

  const analyse = (fen) =>
    new Promise((done) => {
      const found = new Map();
      onLine = (line) => {
        if (line.startsWith('bestmove')) {
          done(Object.fromEntries(found));
          return;
        }
        const m = line.match(/ multipv \d+ score (cp|mate) (-?\d+)(?! (?:lower|upper)bound).* pv (.+)$/);
        if (!m) return;
        const [first, ...rest] = m[3].trim().split(' ');
        const n = Number(m[2]);
        // Mates are stored as +/-(100000 - moves) so that plain comparison works.
        const score = m[1] === 'cp' ? n : n > 0 ? 100000 - n : -100000 - n;
        found.set(first, [score, rest.slice(0, PV_PLIES).join(' ')]);
      };
      send('ucinewgame');
      send(`position fen ${fen}`);
      send(`go depth ${DEPTH}`);
    });

  send('uci');
  send('setoption name Threads value 1');
  send('setoption name Hash value 128');
  send('setoption name MultiPV value 256');
  return { analyse, quit: () => send('quit') };
}

const positions = await loadPositions();
console.log(`${positions.length} positions, depth ${DEPTH}, ${WORKERS} workers`);

const cached =
  !process.env.FORCE && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const results = {};
for (const { key } of positions) if (cached[key]) results[key] = cached[key];
const todo = positions.filter(({ key }) => !results[key]);
console.log(`${todo.length} new positions to analyse`);
let next = 0;
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    const engine = startEngine();
    while (next < todo.length) {
      const { key, fen } = todo[next++];
      results[key] = await engine.analyse(fen);
      if (next % 25 === 0) console.log(`${next}/${todo.length}`);
    }
    engine.quit();
  })
);

mkdirSync(dirname(OUT), { recursive: true });
const body = positions
  .map(({ key }) => `${JSON.stringify(key)}:${JSON.stringify(results[key])}`)
  .join(',\n');
writeFileSync(OUT, `{\n${body}\n}\n`);
console.log(`Wrote ${OUT}`);
