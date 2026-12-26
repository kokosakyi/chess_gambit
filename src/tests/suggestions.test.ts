import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { analyzePosition } from '../engine/chessSearch';
import {
  FAMOUS_ITALIAN_LINES,
  getAllBookPositionChecks,
  getOpeningPositionInfo,
  getSuggestedMovesForPosition,
  isBookPosition,
} from '../data/openingSuggestions';

describe('Opening Atlas Next-Move Suggestions & Engine Candidates', () => {
  it('validates every registered book node and entry move is 100% legal', () => {
    const nodes = getAllBookPositionChecks();
    expect(nodes.length).toBeGreaterThanOrEqual(55);

    for (const node of nodes) {
      const chess = new Chess();
      for (const san of node.moves) {
        const played = chess.move(san);
        expect(played, `Failed move "${san}" in ${node.name}`).not.toBeNull();
      }
      expect(node.entrySans.length).toBeGreaterThanOrEqual(1);
      for (const san of node.entrySans) {
        const copy = new Chess(chess.fen());
        const played = copy.move(san);
        expect(played, `Illegal entry "${san}" at ${node.name}`).not.toBeNull();
      }
    }
  });

  it('validates every Famous Italian variation preset lands on a named book node', () => {
    expect(FAMOUS_ITALIAN_LINES.length).toBeGreaterThanOrEqual(9);

    for (const preset of FAMOUS_ITALIAN_LINES) {
      const chess = new Chess();
      for (const san of preset.moves) {
        const played = chess.move(san);
        expect(played, `Illegal move "${san}" in preset ${preset.id}`).not.toBeNull();
      }
      expect(isBookPosition(chess.fen()), `Preset ${preset.id} not in book`).toBe(true);
      const info = getOpeningPositionInfo(chess.fen());
      expect(info, `Missing info for ${preset.id}`).not.toBeNull();
      expect(info?.eco).toMatch(/^[A-E]\d{2}$/);
      const roads = getSuggestedMovesForPosition(chess.fen());
      expect(roads.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('merges Giuoco Pianissimo and Two Knights 4.d3 transpositions cleanly', () => {
    const viaBc5 = new Chess();
    ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6'].forEach((m) => viaBc5.move(m));

    const viaNf6 = new Chess();
    ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5'].forEach((m) => viaNf6.move(m));

    expect(getOpeningPositionInfo(viaBc5.fen())?.name).toBe(
      getOpeningPositionInfo(viaNf6.fen())?.name
    );
    expect(getSuggestedMovesForPosition(viaBc5.fen()).map((r) => r.san)).toEqual(
      getSuggestedMovesForPosition(viaNf6.fen()).map((r) => r.san)
    );
  });

  it('returns curated legal roads for the Italian Game and Sicilian Defense', () => {
    const italian = new Chess();
    ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'].forEach((m) => italian.move(m));

    expect(isBookPosition(italian.fen())).toBe(true);
    const italianRoads = getSuggestedMovesForPosition(italian.fen());
    expect(italianRoads.length).toBeGreaterThanOrEqual(5);
    expect(italianRoads[0].isPrimary).toBe(true);
    expect(italianRoads.map((r) => r.san)).toContain('Bc5');
    expect(italianRoads.map((r) => r.san)).toContain('Nf6');
    expect(italianRoads.map((r) => r.san)).toContain('Nd4');

    const sicilian = new Chess();
    ['e4', 'c5', 'Nf3'].forEach((m) => sicilian.move(m));
    expect(isBookPosition(sicilian.fen())).toBe(true);
    const sicilianRoads = getSuggestedMovesForPosition(sicilian.fen());
    expect(sicilianRoads[0].san).toBe('d6');
    expect(sicilianRoads[0].label).toBe('Modern Variations');
  });

  it('returns top candidate moves from analyzePosition and falls back cleanly on non-book positions', () => {
    const nonBook = new Chess();
    ['e4', 'a6', 'Bc4', 'b5', 'Bb3', 'Bb7'].forEach((m) => nonBook.move(m));

    expect(isBookPosition(nonBook.fen())).toBe(false);
    const analysis = analyzePosition(nonBook.fen(), 3);
    expect(analysis.topMoves.length).toBeGreaterThanOrEqual(2);
    expect(analysis.topMoves[0].uci).toBe(analysis.bestMoveUci);

    const fallbackRoads = getSuggestedMovesForPosition(nonBook.fen(), analysis.topMoves);
    expect(fallbackRoads.length).toBe(analysis.topMoves.length);
    expect(fallbackRoads[0].isPrimary).toBe(true);

    const legalUcis = new Set(
      nonBook.moves({ verbose: true }).map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
    );
    for (const road of fallbackRoads) {
      expect(legalUcis.has(road.uci)).toBe(true);
    }
  });
});
