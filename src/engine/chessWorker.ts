import { analyzeAllMoves } from './fastSearch';

interface WorkerRequest {
  id: number;
  fen: string;
  timeMs?: number;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, fen, timeMs = 900 } = event.data;
  try {
    self.postMessage({ id, ok: true, lines: analyzeAllMoves(fen, { maxDepth: 8, timeMs }) });
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : 'Engine error',
    });
  }
};
