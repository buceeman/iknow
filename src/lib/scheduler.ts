import type {
  AppState,
  FeynmanRating,
  Lesson,
  LessonWeight,
  ReplanReport,
  ScheduleProfile,
  StudySession,
  Subject,
} from '../types/models';
import { REPETITION_INTERVALS } from './constants';
import {
  addDays,
  diffDays,
  generateId,
  getDayOfWeek,
  isPastSleepCutoff,
  toISODate,
} from './dateUtils';

const WEIGHT_SCORE: Record<LessonWeight, number> = {
  HIGH_CORE: 3,
  MEDIUM: 2,
  LOW_SUPPLEMENT: 1,
};

export interface DaySlotInfo {
  date: string;
  maxSessions: number;
  isBusyDay: boolean;
  used: number;
}

export function getDayCapacity(
  profile: ScheduleProfile,
  dateIso: string,
): { maxSessions: number; isBusyDay: boolean } {
  const override = profile.dailyOverrides.find((o) => o.date === dateIso);
  const dow = getDayOfWeek(dateIso);
  const base = profile.weeklyCapacity[dow];
  if (override) {
    return {
      maxSessions: Math.max(0, override.maxSessions),
      isBusyDay: override.maxSessions <= 2 ? true : base.isBusyDay,
    };
  }
  return { maxSessions: Math.max(0, base.maxSessions), isBusyDay: base.isBusyDay };
}

/**
 * Calculates weekly Prep vs. Study balance based on recent 7 days + planned upcoming 7 days.
 */
export function computePrepStudyBalance(sessions: StudySession[], todayIso = toISODate(new Date())) {
  const start = addDays(todayIso, -6);
  const end = addDays(todayIso, 7);

  const relevant = sessions.filter(
    (s) => s.status !== 'SKIPPED' && s.date >= start && s.date <= end,
  );
  const prepCount = relevant.filter((s) => s.sessionType === 'PREP').length;
  const studyCount = relevant.filter((s) => s.sessionType !== 'PREP').length;
  const total = prepCount + studyCount;

  const prepRatio = total === 0 ? 0 : Math.round((prepCount / total) * 100);
  const studyRatio = total === 0 ? 100 : 100 - prepRatio;

  return {
    prepCount,
    studyCount,
    total,
    prepRatio,
    studyRatio,
    isWarning: total > 0 && prepRatio > 20,
  };
}

/**
 * Calculates subject readiness percentage based on lesson statuses.
 */
export function computeSubjectReadiness(lessons: Lesson[], subjectId: string): number {
  const subjectLessons = lessons.filter((l) => l.subjectId === subjectId);
  if (subjectLessons.length === 0) return 0;

  let weightedEarned = 0;
  let weightedTotal = 0;

  for (const lesson of subjectLessons) {
    const w = WEIGHT_SCORE[lesson.weight];
    weightedTotal += w;
    switch (lesson.status) {
      case 'MASTERED':
        weightedEarned += w * 1.0;
        break;
      case 'PROCESSED':
        weightedEarned += w * 0.72;
        break;
      case 'NEEDS_REVIEW':
        weightedEarned += w * 0.45;
        break;
      case 'PREPARED':
        weightedEarned += w * 0.25;
        break;
      case 'NOT_STARTED':
        weightedEarned += 0;
        break;
    }
  }

  return Math.round((weightedEarned / weightedTotal) * 100);
}

/**
 * Counts how many DEEP_STUDY sessions have been completed for a given lesson.
 */
export function getCompletedDeepStudyCount(
  sessions: StudySession[],
  lessonId: string,
): number {
  return sessions.filter(
    (s) =>
      s.lessonId === lessonId &&
      s.sessionType === 'DEEP_STUDY' &&
      s.status === 'COMPLETED',
  ).length;
}

interface PendingTask {
  lesson: Lesson;
  subject: Subject;
  sessionType: StudySession['sessionType'];
  priorityScore: number;
  earliestDate: string;
  latestDate: string; // examDate - 1 (or -2 for DEEP_STUDY)
  isLight: boolean;
}

function getPriorityScore(lesson: Lesson, subject: Subject, todayIso: string): number {
  const daysToExam = Math.max(1, diffDays(todayIso, subject.examDate));
  const urgency = Math.max(1, 30 - daysToExam);
  const weightBoost = WEIGHT_SCORE[lesson.weight] * 25;
  const reviewBoost = lesson.status === 'NEEDS_REVIEW' ? 40 : 0;
  return urgency * 2 + weightBoost + subject.priority * 6 + reviewBoost;
}

/**
 * Interleaves sessions within a day so consecutive sessions avoid repeating the same subject
 * whenever more than 2 sessions are scheduled on that day.
 */
function interleaveDaySessions(
  sessions: StudySession[],
  lessonToSubject: Map<string, string>,
): StudySession[] {
  if (sessions.length <= 2) {
    return sessions.map((s, idx) => ({ ...s, orderInDay: idx + 1 }));
  }

  const remaining = [...sessions];
  const result: StudySession[] = [];
  let lastSubjectId: string | null = null;

  while (remaining.length > 0) {
    const nextIdx = remaining.findIndex(
      (s) => lessonToSubject.get(s.lessonId) !== lastSubjectId,
    );
    const chosenIdx = nextIdx >= 0 ? nextIdx : 0;
    const [chosen] = remaining.splice(chosenIdx, 1);
    result.push({ ...chosen, orderInDay: result.length + 1 });
    lastSubjectId = lessonToSubject.get(chosen.lessonId) ?? null;
  }

  return result;
}

/**
 * Pure Dynamic Replan engine:
 * - Preserves completed & skipped historical sessions
 * - Rebuilds future PLANNED sessions from today (or tomorrow if past sleepCutoffTime)
 * - Enforces Pareto priority, busy-day lightness, exam-eve review-only buffer,
 *   spaced repetition gaps, and subject interleaving.
 */
export function runDynamicReplan(
  state: AppState,
  options: { now?: Date; todayIso?: string } = {},
): { sessions: StudySession[]; report: ReplanReport } {
  const now = options.now ?? new Date();
  const todayIso = options.todayIso ?? toISODate(now);
  const pastCutoff = isPastSleepCutoff(state.scheduleProfile.sleepCutoffTime, now);

  // Keep completed/skipped/in-progress sessions as historical record
  const keptSessions = state.sessions.filter(
    (s) => s.status === 'COMPLETED' || s.status === 'SKIPPED' || s.status === 'IN_PROGRESS',
  );

  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));
  const lessonToSubject = new Map(state.lessons.map((l) => [l.id, l.subjectId]));

  // Find furthest exam date (at least +14 days window)
  const latestExamDate = state.subjects.reduce(
    (max, s) => (s.examDate > max ? s.examDate : max),
    addDays(todayIso, 14),
  );

  const startDate = pastCutoff ? addDays(todayIso, 1) : todayIso;
  const warnings: string[] = [];

  if (pastCutoff) {
    warnings.push(
      `Alvásvédelem aktív (${state.scheduleProfile.sleepCutoffTime} után): az új blokkok holnaptól indulnak.`,
    );
  }

  // Build available day slots map
  const totalDays = Math.max(7, diffDays(startDate, latestExamDate) + 1);
  const daySlots: DaySlotInfo[] = [];
  for (let i = 0; i < totalDays; i++) {
    const date = addDays(startDate, i);
    const cap = getDayCapacity(state.scheduleProfile, date);
    const alreadyUsed = keptSessions.filter(
      (s) => s.date === date && s.status !== 'SKIPPED',
    ).length;
    daySlots.push({
      date,
      maxSessions: cap.maxSessions,
      isBusyDay: cap.isBusyDay,
      used: alreadyUsed,
    });
  }

  const tasks: PendingTask[] = [];

  for (const lesson of state.lessons) {
    const subject = subjectMap.get(lesson.subjectId);
    if (!subject) continue;

    // Skip lessons whose exam has already passed
    if (subject.examDate < startDate) continue;

    const latestReviewDate =
      addDays(subject.examDate, -1) >= startDate
        ? addDays(subject.examDate, -1)
        : subject.examDate;
    const latestDeepDate =
      addDays(subject.examDate, -2) >= startDate
        ? addDays(subject.examDate, -2)
        : latestReviewDate;

    const basePriority = getPriorityScore(lesson, subject, todayIso);

    const completedDeep = getCompletedDeepStudyCount(keptSessions, lesson.id);
    const remainingDeep = Math.max(0, Math.max(1, lesson.estimatedBlocks) - completedDeep);

    if (lesson.status === 'NOT_STARTED') {
      // Short PREP block first, then remaining DEEP_STUDY blocks
      tasks.push({
        lesson,
        subject,
        sessionType: 'PREP',
        priorityScore: basePriority + 10,
        earliestDate: startDate,
        latestDate: latestDeepDate,
        isLight: false,
      });

      for (let b = 0; b < Math.max(1, remainingDeep); b++) {
        tasks.push({
          lesson,
          subject,
          sessionType: 'DEEP_STUDY',
          priorityScore: basePriority - b * 2,
          earliestDate: startDate,
          latestDate: latestDeepDate,
          isLight: false,
        });
      }
    } else if (lesson.status === 'PREPARED') {
      // Optional Audio Prime if audio exists and lesson is high/medium and not started yet
      const hasAudio = state.materials.some(
        (m) =>
          m.lessonId === lesson.id &&
          m.type === 'AUDIO_OVERVIEW' &&
          m.status === 'READY',
      );
      if (hasAudio && lesson.weight !== 'LOW_SUPPLEMENT' && completedDeep === 0) {
        tasks.push({
          lesson,
          subject,
          sessionType: 'AUDIO_PRIME',
          priorityScore: basePriority + 12,
          earliestDate: startDate,
          latestDate: latestDeepDate,
          isLight: true,
        });
      }
      for (let b = 0; b < Math.max(1, remainingDeep); b++) {
        tasks.push({
          lesson,
          subject,
          sessionType: 'DEEP_STUDY',
          priorityScore: basePriority - b * 2,
          earliestDate: startDate,
          latestDate: latestDeepDate,
          isLight: false,
        });
      }
    } else if (lesson.status === 'NEEDS_REVIEW') {
      tasks.push({
        lesson,
        subject,
        sessionType: 'SPACED_REVIEW',
        priorityScore: basePriority + 30,
        earliestDate: startDate,
        latestDate: latestReviewDate,
        isLight: true,
      });
    } else if (lesson.status === 'PROCESSED') {
      const reviewDate =
        lesson.nextReviewDate && lesson.nextReviewDate >= startDate
          ? lesson.nextReviewDate
          : startDate;
      tasks.push({
        lesson,
        subject,
        sessionType: 'SPACED_REVIEW',
        priorityScore: basePriority + 15,
        earliestDate: reviewDate,
        latestDate: latestReviewDate,
        isLight: true,
      });
    } else if (lesson.status === 'MASTERED' && lesson.nextReviewDate) {
      if (lesson.nextReviewDate >= startDate && lesson.nextReviewDate <= latestReviewDate) {
        tasks.push({
          lesson,
          subject,
          sessionType: 'SPACED_REVIEW',
          priorityScore: basePriority - 10,
          earliestDate: lesson.nextReviewDate,
          latestDate: latestReviewDate,
          isLight: true,
        });
      }
    }
  }

  // Sort by Pareto priority descending
  tasks.sort((a, b) => b.priorityScore - a.priorityScore);

  const newlyPlanned: StudySession[] = [];
  const lessonScheduledDates = new Map<string, string[]>();
  const overflowLessonIds = new Set<string>();
  let overloadCount = 0;

  for (const task of tasks) {
    const existingDates = lessonScheduledDates.get(task.lesson.id) ?? [];

    // Filter candidate slots within [earliestDate, latestDate] that have room
    const candidates = daySlots.filter(
      (slot) =>
        slot.date >= task.earliestDate &&
        slot.date <= task.latestDate &&
        slot.used < slot.maxSessions,
    );

    if (candidates.length === 0) {
      overloadCount++;
      overflowLessonIds.add(task.lesson.id);
      continue;
    }

    // Score each candidate day:
    // - Busy days strongly prefer light tasks (AUDIO_PRIME, SPACED_REVIEW)
    // - Free days prefer DEEP_STUDY
    // - Spaced repetition prefers not stacking same lesson on same day when alternatives exist
    // - Mild preference for earlier days when priority is high
    const ranked = candidates
      .map((slot) => {
        let score = 0;
        const diffFromStart = diffDays(startDate, slot.date);

        if (task.isLight) {
          score += slot.isBusyDay ? 30 : 10;
        } else {
          score += slot.isBusyDay ? -25 : 25;
        }

        // Exam-eve (last 1 day before exam) strictly favors SPACED_REVIEW
        const daysBeforeExam = diffDays(slot.date, task.subject.examDate);
        if (daysBeforeExam <= 1 && task.sessionType === 'DEEP_STUDY') {
          score -= 80;
        }

        // Avoid cramming same lesson on the same day if it's a review
        const sameLessonSameDay = existingDates.includes(slot.date);
        if (sameLessonSameDay) {
          score -= task.sessionType === 'SPACED_REVIEW' ? 50 : 12;
        }

        // Mild preference for distributing work smoothly
        score -= slot.used * 3;
        score -= diffFromStart * 1.5;

        return { slot, score };
      })
      .sort((a, b) => b.score - a.score);

    const bestSlot = ranked[0].slot;
    bestSlot.used += 1;

    newlyPlanned.push({
      id: generateId('ses'),
      date: bestSlot.date,
      orderInDay: 0,
      lessonId: task.lesson.id,
      sessionType: task.sessionType,
      status: 'PLANNED',
      recallScore: null,
      feynmanRating: null,
    });

    existingDates.push(bestSlot.date);
    lessonScheduledDates.set(task.lesson.id, existingDates);
  }

  // Group planned sessions by date and interleave across subjects
  const byDate = new Map<string, StudySession[]>();
  for (const s of newlyPlanned) {
    const list = byDate.get(s.date) ?? [];
    list.push(s);
    byDate.set(s.date, list);
  }

  const interleavedPlanned: StudySession[] = [];
  for (const [, list] of byDate.entries()) {
    interleavedPlanned.push(...interleaveDaySessions(list, lessonToSubject));
  }

  const suggestedTrimLessonIds = state.lessons
    .filter(
      (l) =>
        l.weight === 'LOW_SUPPLEMENT' &&
        (l.status === 'NOT_STARTED' || l.status === 'PREPARED'),
    )
    .map((l) => l.id);

  if (overloadCount > 0) {
    warnings.push(
      `${overloadCount} blokk már nem fér bele a vizsgadátumig a jelenlegi napi kapacitással. Érdemes a kiegészítő (LOW_SUPPLEMENT) leckéket rövidíteni vagy extra kapacitást hozzáadni.`,
    );
  }

  const finalSessions = [...keptSessions, ...interleavedPlanned].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.orderInDay - b.orderInDay;
  });

  return {
    sessions: finalSessions,
    report: {
      totalPlanned: interleavedPlanned.length,
      overloadCount,
      warnings,
      sleepCutoffAdjusted: pastCutoff,
      suggestedTrimLessonIds: overloadCount > 0 ? suggestedTrimLessonIds : [],
    },
  };
}

/**
 * Shared Active Recall Gate / Spaced Repetition transition helper.
 * Used by both Focus Session completion and the Exam Simulator (Tételhúzó).
 */
export function applyLessonRating(
  lesson: Lesson,
  payload: { recallScore: number | null; feynmanRating: FeynmanRating | null },
  todayIso = toISODate(new Date()),
  source: 'FOCUS' | 'EXAM_SIM' = 'FOCUS',
): Lesson {
  const { recallScore, feynmanRating } = payload;
  const isConfused =
    feynmanRating === 'CONFUSED' || (recallScore !== null && recallScore < 60);
  const isClear =
    feynmanRating === 'CLEAR' || (recallScore !== null && recallScore >= 80);

  // Guardrail #4: prevent advancing Spaced Repetition stage multiple times on the same day
  const alreadyAdvancedToday = (lesson.reviewHistory ?? []).some(
    (entry) =>
      entry.date === todayIso &&
      (entry.feynmanRating === 'CLEAR' ||
        (entry.recallScore !== null && entry.recallScore >= 80)),
  );

  const reviewHistory = [
    ...(lesson.reviewHistory ?? []),
    { date: todayIso, recallScore, feynmanRating, source },
  ];

  if (isConfused) {
    return {
      ...lesson,
      status: 'NEEDS_REVIEW',
      repetitionStage: Math.max(1, lesson.repetitionStage),
      nextReviewDate: addDays(todayIso, 1),
      reviewHistory,
    };
  }

  if (isClear) {
    if (alreadyAdvancedToday && lesson.repetitionStage >= 1) {
      const currentInterval = REPETITION_INTERVALS[lesson.repetitionStage] ?? 1;
      return {
        ...lesson,
        status: lesson.repetitionStage >= 3 ? 'MASTERED' : 'PROCESSED',
        repetitionStage: lesson.repetitionStage,
        nextReviewDate: lesson.nextReviewDate ?? addDays(todayIso, currentInterval),
        reviewHistory,
      };
    }

    const nextStage = Math.min(3, lesson.repetitionStage + 1);
    const intervalDays = REPETITION_INTERVALS[nextStage] ?? 7;
    return {
      ...lesson,
      status: nextStage >= 3 ? 'MASTERED' : 'PROCESSED',
      repetitionStage: nextStage,
      nextReviewDate: addDays(todayIso, intervalDays),
      reviewHistory,
    };
  }

  // PARTIAL / 60-79%
  const nextStage = Math.max(1, lesson.repetitionStage);
  return {
    ...lesson,
    status: 'PROCESSED',
    repetitionStage: nextStage,
    nextReviewDate: addDays(todayIso, 1),
    reviewHistory,
  };
}

/**
 * Active Recall Gate: updates lesson status, repetitionStage, and nextReviewDate
 * strictly enforcing multi-block completion and spaced repetition (+1, +3, +7 days) intervals.
 */
export function applySessionCompletion(
  state: AppState,
  sessionId: string,
  payload: { recallScore: number | null; feynmanRating: FeynmanRating | null },
  todayIso = toISODate(new Date()),
): AppState {
  const session = state.sessions.find((s) => s.id === sessionId);
  if (!session) return state;

  const updatedSessions: StudySession[] = state.sessions.map((s) =>
    s.id === sessionId
      ? {
          ...s,
          status: 'COMPLETED',
          recallScore: payload.recallScore,
          feynmanRating: payload.feynmanRating,
        }
      : s,
  );

  const updatedLessons: Lesson[] = state.lessons.map((lesson) => {
    if (lesson.id !== session.lessonId) return lesson;

    if (session.sessionType === 'PREP') {
      return {
        ...lesson,
        status: lesson.status === 'NOT_STARTED' ? 'PREPARED' : lesson.status,
      };
    }

    if (session.sessionType === 'AUDIO_PRIME') {
      // Guardrail #3: Audio alone never marks a lesson as PROCESSED!
      return lesson;
    }

    // Multi-block DEEP_STUDY guard: keep lesson PREPARED until all estimatedBlocks are finished
    // (CONFUSED / <60% still flags NEEDS_REVIEW immediately so weak spots surface right away)
    const isConfusedRating =
      payload.feynmanRating === 'CONFUSED' ||
      (payload.recallScore !== null && payload.recallScore < 60);
    if (
      !isConfusedRating &&
      session.sessionType === 'DEEP_STUDY' &&
      (lesson.status === 'NOT_STARTED' || lesson.status === 'PREPARED') &&
      lesson.estimatedBlocks > 1
    ) {
      const completedDeep = getCompletedDeepStudyCount(updatedSessions, lesson.id);
      if (completedDeep < lesson.estimatedBlocks) {
        return {
          ...lesson,
          status: 'PREPARED',
          reviewHistory: [
            ...(lesson.reviewHistory ?? []),
            {
              date: todayIso,
              recallScore: payload.recallScore,
              feynmanRating: payload.feynmanRating,
              source: 'FOCUS',
            },
          ],
        };
      }
    }

    return applyLessonRating(lesson, payload, todayIso);
  });

  return {
    ...state,
    updatedAt: new Date().toISOString(),
    lessons: updatedLessons,
    sessions: updatedSessions,
  };
}
