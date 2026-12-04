import type { OpeningLesson } from '../types/lesson';
import { ITALIAN_GAME_LESSON } from './italianGameLesson';

export interface CatalogItemSummary {
  id: string;
  title: string;
  side: 'white' | 'black';
  eloRange: string;
  durationLabel: string;
  tagline: string;
  status: 'available' | 'coming-soon';
  themes: string[];
}

export const OPENINGS_CATALOG: CatalogItemSummary[] = [
  {
    id: ITALIAN_GAME_LESSON.id,
    title: ITALIAN_GAME_LESSON.title,
    side: ITALIAN_GAME_LESSON.side,
    eloRange: ITALIAN_GAME_LESSON.eloRange,
    durationLabel: ITALIAN_GAME_LESSON.durationLabel,
    tagline: ITALIAN_GAME_LESSON.tagline,
    status: 'available',
    themes: ['f7 Diagonal Pressure', 'c3–d4 Center Break', '3 Sparring Lines'],
  },
  {
    id: 'london-system',
    title: 'The London System',
    side: 'white',
    eloRange: '400–1000 ELO',
    durationLabel: '3.5 min · Episode 2',
    tagline: 'A rock-solid pyramid setup (d4, Bf4, e3, c3) you can play against almost anything.',
    status: 'coming-soon',
    themes: ['Repeatable Setup', 'King-Side Attack', 'Anti-Trick Structure'],
  },
  {
    id: 'caro-kann-defense',
    title: 'The Caro-Kann Defense',
    side: 'black',
    eloRange: '500–1000 ELO',
    durationLabel: '3.5 min · Episode 3',
    tagline: 'Meet 1.e4 with c6 and d5—solid structure with zero early f7 headaches.',
    status: 'coming-soon',
    themes: ['Counter 1.e4 Safely', 'Free Light Bishop', 'Endgame Edge'],
  },
  {
    id: 'queens-gambit-declined',
    title: 'Queen’s Gambit Declined',
    side: 'black',
    eloRange: '500–1000 ELO',
    durationLabel: '4 min · Episode 4',
    tagline: 'Hold the d5 anchor against 1.d4 + 2.c4 without falling into cheap traps.',
    status: 'coming-soon',
    themes: ['Defend vs 1.d4', 'Central Tension', 'Safe Castling'],
  },
];

export function getLessonById(id: string): OpeningLesson | null {
  if (id === ITALIAN_GAME_LESSON.id) {
    return ITALIAN_GAME_LESSON;
  }
  return null;
}
