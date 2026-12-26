export type LessonWeight = 'HIGH_CORE' | 'MEDIUM' | 'LOW_SUPPLEMENT';

export type LessonStatus =
  | 'NOT_STARTED'
  | 'PREPARED'
  | 'PROCESSED'
  | 'NEEDS_REVIEW'
  | 'MASTERED';

export type MaterialType =
  | 'EXPLANATION_PDF'
  | 'FLASHCARDS_QUIZ'
  | 'MINDMAP'
  | 'AUDIO_OVERVIEW';

export type MaterialStatus = 'MISSING' | 'READY' | 'SKIPPED_BY_WEIGHT';

export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export type SessionType = 'PREP' | 'AUDIO_PRIME' | 'DEEP_STUDY' | 'SPACED_REVIEW';

export type SessionStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED';

export type FeynmanRating = 'CLEAR' | 'PARTIAL' | 'CONFUSED';

export interface QualityChecklist {
  hasOutline: boolean;
  hasBlockSummaries: boolean;
  hasGlossary: boolean;
  hasCheckQuestions: boolean;
}

export interface Subject {
  id: string;
  name: string;
  examDate: string; // YYYY-MM-DD
  color: string;
  priority: number; // 1–5
}

export interface ReviewHistoryEntry {
  date: string; // YYYY-MM-DD
  recallScore: number | null;
  feynmanRating: FeynmanRating | null;
  source: 'FOCUS' | 'EXAM_SIM';
}

export interface Lesson {
  id: string;
  subjectId: string;
  orderIndex: number;
  title: string;
  weight: LessonWeight;
  estimatedBlocks: number;
  status: LessonStatus;
  repetitionStage: number; // 0 = new, 1 = +1d, 2 = +3d, 3 = +7d
  nextReviewDate: string | null; // YYYY-MM-DD | null
  feynmanNotes?: string;
  cornellCues?: string;
  cornellSummary?: string;
  progressBookmark?: string;
  reviewHistory?: ReviewHistoryEntry[];
}

export interface MaterialAsset {
  id: string;
  lessonId: string;
  type: MaterialType;
  status: MaterialStatus;
  resourceLinkOrNote: string;
  qualityChecklist?: QualityChecklist;
}

export interface DayCapacity {
  maxSessions: number;
  isBusyDay: boolean;
}

export interface DailyOverride {
  date: string; // YYYY-MM-DD
  maxSessions: number;
  note?: string;
}

export interface PomodoroConfig {
  focusMinutes: 25 | 40;
  shortBreakMinutes: 5 | 10;
  longBreakMinutes: 15 | 30;
}

export interface ScheduleProfile {
  weeklyCapacity: Record<DayOfWeek, DayCapacity>;
  dailyOverrides: DailyOverride[];
  pomodoroConfig: PomodoroConfig;
  sleepCutoffTime: string; // e.g. "21:00"
}

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD
  orderInDay: number;
  lessonId: string;
  sessionType: SessionType;
  status: SessionStatus;
  recallScore: number | null; // 0–100
  feynmanRating: FeynmanRating | null;
}

export interface AppState {
  schemaVersion: number;
  updatedAt: string; // ISO timestamp
  subjects: Subject[];
  lessons: Lesson[];
  materials: MaterialAsset[];
  scheduleProfile: ScheduleProfile;
  sessions: StudySession[];
}

export type AppView = 'dashboard' | 'curriculum' | 'focus' | 'schedule' | 'guide';

export interface GistCredentials {
  token: string;
  gistId: string;
}

export type SyncStatus =
  | 'local'
  | 'syncing'
  | 'synced'
  | 'update_available'
  | 'error'
  | 'pending_offline';

export interface ReplanReport {
  totalPlanned: number;
  overloadCount: number;
  warnings: string[];
  sleepCutoffAdjusted: boolean;
  suggestedTrimLessonIds: string[];
}
