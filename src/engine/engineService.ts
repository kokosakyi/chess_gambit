import { normalizeFenKey } from '../data/openingSuggestions';
import { analysisFromLines, type EngineAnalysis } from './chessSearch';
import { analyzeAllMoves, type MoveLine } from './fastSearch';
import type { ReviewSource } from './moveReview';

export interface ScoredPosition {
  /** One entry for every legal move. */
  lines: MoveLine[];
  source: ReviewSource;
}

type ReviewTable = Record<string, Record<string, [score: number, pv: string]>>;

interface PendingSearch {
  resolve: (value: MoveLine[]) => void;
  reject: (reason?: unknown) => void;
}

const CACHE_LIMIT = 200;

/**
 * Scores positions for the coach. Book positions come from precomputed Stockfish
 * data (loaded on first use); everything else is searched in a Web Worker.
 */
class EngineService {
  private worker: Worker | null = null;
  private reqId = 0;
  private pending = new Map<number, PendingSearch>();
  private table: Promise<ReviewTable> | null = null;
  private cache = new Map<string, Promise<ScoredPosition>>();

  private loadTable(): Promise<ReviewTable> {
    this.table ??= import('../data/generated/moveReviews.json')
      .then((module) => module.default as unknown as ReviewTable)
      .catch(() => {
        // Offline or failed chunk: fall back to the built-in engine, try again next time.
        this.table = null;
        return {};
      });
    return this.table;
  }

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (!this.worker) {
      this.worker = new Worker(new URL('./chessWorker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (
        event: MessageEvent<{ id: number; ok: boolean; lines?: MoveLine[]; error?: string }>
      ) => {
        const { id, ok, lines, error } = event.data;
        const entry = this.pending.get(id);
        if (!entry) return;
        this.pending.delete(id);
        if (ok && lines) entry.resolve(lines);
        else entry.reject(new Error(error || 'Engine analysis failed'));
      };
    }
    return this.worker;
  }

  private search(fen: string, timeMs: number): Promise<MoveLine[]> {
    const worker = this.ensureWorker();
    if (!worker) return Promise.resolve(analyzeAllMoves(fen, { maxDepth: 8, timeMs }));
    const id = ++this.reqId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, fen, timeMs });
    });
  }

  /** Scores every legal move in the position. */
  public score(fen: string, timeMs = 900): Promise<ScoredPosition> {
    const key = normalizeFenKey(fen);
    const cached = this.cache.get(key);
    if (cached) return cached;
    const result = this.loadTable().then(async (table): Promise<ScoredPosition> => {
      const known = table[key];
      if (known) {
        const lines = Object.entries(known).map(([uci, [score, pv]]) => ({
          uci,
          score,
          pv: pv ? pv.split(' ') : [],
        }));
        return { lines, source: 'stockfish' };
      }
      return { lines: await this.search(fen, timeMs), source: 'builtin' };
    });
    result.catch(() => this.cache.delete(key));
    this.cache.set(key, result);
    if (this.cache.size > CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value!);
    return result;
  }

  public evaluate(fen: string): Promise<EngineAnalysis> {
    return this.score(fen).then(({ lines }) => analysisFromLines(fen, lines));
  }

  public dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    // Drop unfinished searches so a remount starts them again.
    this.pending.clear();
    this.cache.clear();
  }
}

export const engineService = new EngineService();
