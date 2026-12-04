import { analyzePosition, type EngineAnalysis } from './chessSearch';

interface PendingEval {
  resolve: (value: EngineAnalysis) => void;
  reject: (reason?: unknown) => void;
}

/**
 * Clean UCI-compatible adapter boundary for "What if?" sandbox evaluation.
 * Runs tactical search inside a Web Worker when available (and falls back cleanly
 * if Workers are unavailable in tests/SSR).
 */
class EngineService {
  private worker: Worker | null = null;
  private reqId = 0;
  private pending = new Map<number, PendingEval>();

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (!this.worker) {
      this.worker = new Worker(new URL('./chessWorker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; analysis?: EngineAnalysis; error?: string }>) => {
        const { id, ok, analysis, error } = event.data;
        const entry = this.pending.get(id);
        if (!entry) return;
        this.pending.delete(id);
        if (ok && analysis) {
          entry.resolve(analysis);
        } else {
          entry.reject(new Error(error || 'Engine analysis failed'));
        }
      };
    }
    return this.worker;
  }

  public evaluate(fen: string, depth = 3): Promise<EngineAnalysis> {
    const worker = this.ensureWorker();
    if (!worker) {
      return Promise.resolve(analyzePosition(fen, depth));
    }

    const id = ++this.reqId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, fen, depth });
    });
  }

  public dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pending.clear();
  }
}

export const engineService = new EngineService();
