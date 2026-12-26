import type {
  DayOfWeek,
  FeynmanRating,
  LessonStatus,
  LessonWeight,
  MaterialType,
  SessionType,
} from '../types/models';

export const DAY_ORDER: DayOfWeek[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export const DAY_LABELS: Record<DayOfWeek, string> = {
  MON: 'Hétfő',
  TUE: 'Kedd',
  WED: 'Szerda',
  THU: 'Csütörtök',
  FRI: 'Péntek',
  SAT: 'Szombat',
  SUN: 'Vasárnap',
};

export const DAY_SHORT_LABELS: Record<DayOfWeek, string> = {
  MON: 'H',
  TUE: 'K',
  WED: 'Sze',
  THU: 'Cs',
  FRI: 'P',
  SAT: 'Szo',
  SUN: 'V',
};

export const WEIGHT_LABELS: Record<LessonWeight, string> = {
  HIGH_CORE: 'Alapozó / Nehéz',
  MEDIUM: 'Közepes',
  LOW_SUPPLEMENT: 'Kiegészítő',
};

export const WEIGHT_SHORT: Record<LessonWeight, string> = {
  HIGH_CORE: 'Magas (80/20)',
  MEDIUM: 'Közepes',
  LOW_SUPPLEMENT: 'Kiegészítő',
};

export const LESSON_STATUS_LABELS: Record<LessonStatus, string> = {
  NOT_STARTED: 'Nem indult',
  PREPARED: 'Előkészítve',
  PROCESSED: 'Feldolgozva',
  NEEDS_REVIEW: 'Ismétlendő',
  MASTERED: 'Elsajátítva',
};

export const MATERIAL_TYPES: MaterialType[] = [
  'EXPLANATION_PDF',
  'FLASHCARDS_QUIZ',
  'MINDMAP',
  'AUDIO_OVERVIEW',
];

export const MATERIAL_LABELS: Record<MaterialType, string> = {
  EXPLANATION_PDF: 'Magyarázó PDF',
  FLASHCARDS_QUIZ: 'Kártya / Kvíz',
  MINDMAP: 'Gondolattérkép',
  AUDIO_OVERVIEW: 'Audió összefoglaló',
};

export const MATERIAL_SHORT_LABELS: Record<MaterialType, string> = {
  EXPLANATION_PDF: 'PDF',
  FLASHCARDS_QUIZ: 'Kártya',
  MINDMAP: 'Térkép',
  AUDIO_OVERVIEW: 'Audió',
};

export const SESSION_TYPE_LABELS: Record<SessionType, string> = {
  PREP: 'Anyag-előkészítés',
  AUDIO_PRIME: 'Útközbeni audió',
  DEEP_STUDY: 'Fókusz tanulás',
  SPACED_REVIEW: 'Elosztott ismétlés',
};

export const FEYNMAN_LABELS: Record<FeynmanRating, string> = {
  CLEAR: 'Tisztán megy',
  PARTIAL: 'Részben megy',
  CONFUSED: 'Zavaros',
};

export const REPETITION_INTERVALS: Record<number, number> = {
  1: 1,
  2: 3,
  3: 7,
};

export const SUBJECT_COLORS = [
  '#0F766E', // Deep teal
  '#1D4ED8', // Academic blue
  '#B45309', // Warm amber
  '#9F1239', // Deep crimson
  '#334155', // Slate
  '#166534', // Forest green
];

/**
 * Recommended materials based on Pareto weight (Guided Creation Wizard rule).
 */
export function getRecommendedMaterialTypes(weight: LessonWeight): MaterialType[] {
  switch (weight) {
    case 'HIGH_CORE':
      return ['EXPLANATION_PDF', 'FLASHCARDS_QUIZ', 'MINDMAP', 'AUDIO_OVERVIEW'];
    case 'MEDIUM':
      return ['EXPLANATION_PDF', 'FLASHCARDS_QUIZ', 'AUDIO_OVERVIEW'];
    case 'LOW_SUPPLEMENT':
      return ['EXPLANATION_PDF', 'FLASHCARDS_QUIZ'];
  }
}

export function getOptionalMaterialTypes(weight: LessonWeight): MaterialType[] {
  if (weight === 'MEDIUM') return ['AUDIO_OVERVIEW'];
  return [];
}

export const STORAGE_KEY = 'oxipo_study_state_v1';
export const GIST_CREDENTIALS_KEY = 'oxipo_gist_credentials_v1';
export const GIST_FILENAME = 'study-system-data.json';
