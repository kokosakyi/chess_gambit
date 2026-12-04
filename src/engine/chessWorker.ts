import { analyzePosition } from './chessSearch';

interface WorkerRequest {
  id: number;
  fen: string;
  depth?: number;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, fen, depth = 3 } = event.data;
  try {
    const analysis = analyzePosition(fen, depth);
    self.postMessage({ id, ok: true, analysis });
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : 'Engine error',
    });
  }
};
