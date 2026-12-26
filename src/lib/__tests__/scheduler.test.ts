import { describe, expect, it } from 'vitest';
import type { AppState, Lesson, ScheduleProfile, Subject } from '../../types/models';
import { addDays } from '../dateUtils';
import {
  applySessionCompletion,
  computePrepStudyBalance,
  computeSubjectReadiness,
  getDayCapacity,
  runDynamicReplan,
} from '../scheduler';

const TODAY = '2026-12-26'; // Saturday

function createBaseProfile(): ScheduleProfile {
  return {
    weeklyCapacity: {
      MON: { maxSessions: 2, isBusyDay: true },
      TUE: { maxSessions: 4, isBusyDay: false },
      WED: { maxSessions: 2, isBusyDay: true },
      THU: { maxSessions: 4, isBusyDay: false },
      FRI: { maxSessions: 3, isBusyDay: false },
      SAT: { maxSessions: 4, isBusyDay: false },
      SUN: { maxSessions: 4, isBusyDay: false },
    },
    dailyOverrides: [],
    pomodoroConfig: {
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
    },
    sleepCutoffTime: '21:00',
  };
}

function createBaseState(overrides: Partial<AppState> = {}): AppState {
  const subjects: Subject[] = [
    {
      id: 'sub-a',
      name: 'Szociálpolitika II.',
      examDate: addDays(TODAY, 6),
      color: '#0F766E',
      priority: 5,
    },
    {
      id: 'sub-b',
      name: 'Közigazgatási jog',
      examDate: addDays(TODAY, 10),
      color: '#1D4ED8',
      priority: 3,
    },
  ];

  const lessons: Lesson[] = [
    {
      id: 'les-core',
      subjectId: 'sub-a',
      orderIndex: 1,
      title: 'Alapozó tétel',
      weight: 'HIGH_CORE',
      estimatedBlocks: 2,
      status: 'PREPARED',
      repetitionStage: 0,
      nextReviewDate: null,
    },
    {
      id: 'les-low',
      subjectId: 'sub-b',
      orderIndex: 1,
      title: 'Kiegészítő tétel',
      weight: 'LOW_SUPPLEMENT',
      estimatedBlocks: 1,
      status: 'NOT_STARTED',
      repetitionStage: 0,
      nextReviewDate: null,
    },
  ];

  return {
    schemaVersion: 1,
    updatedAt: '2026-12-26T10:00:00.000Z',
    subjects,
    lessons,
    materials: [],
    scheduleProfile: createBaseProfile(),
    sessions: [],
    ...overrides,
  };
}

describe('getDayCapacity', () => {
  it('uses weekly capacity by default', () => {
    const profile = createBaseProfile();
    expect(getDayCapacity(profile, '2026-12-28')).toEqual({
      maxSessions: 2,
      isBusyDay: true,
    });
    expect(getDayCapacity(profile, '2026-12-29')).toEqual({
      maxSessions: 4,
      isBusyDay: false,
    });
  });

  it('applies dailyOverrides and marks <= 2 capacity as busy', () => {
    const profile = createBaseProfile();
    profile.dailyOverrides = [{ date: '2026-12-29', maxSessions: 1, note: 'Vizsga' }];
    expect(getDayCapacity(profile, '2026-12-29')).toEqual({
      maxSessions: 1,
      isBusyDay: true,
    });
  });
});

describe('computePrepStudyBalance', () => {
  it('returns 0% prep / 100% study and no warning when there are no sessions', () => {
    const res = computePrepStudyBalance([], TODAY);
    expect(res.prepRatio).toBe(0);
    expect(res.studyRatio).toBe(100);
    expect(res.isWarning).toBe(false);
  });

  it('warns when PREP exceeds 20% of non-skipped sessions', () => {
    const res = computePrepStudyBalance(
      [
        {
          id: '1',
          date: TODAY,
          orderInDay: 1,
          lessonId: 'les-core',
          sessionType: 'PREP',
          status: 'COMPLETED',
          recallScore: null,
          feynmanRating: null,
        },
        {
          id: '2',
          date: TODAY,
          orderInDay: 2,
          lessonId: 'les-core',
          sessionType: 'DEEP_STUDY',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
        {
          id: '3',
          date: TODAY,
          orderInDay: 3,
          lessonId: 'les-core',
          sessionType: 'SPACED_REVIEW',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
        {
          id: '4',
          date: TODAY,
          orderInDay: 4,
          lessonId: 'les-core',
          sessionType: 'DEEP_STUDY',
          status: 'SKIPPED',
          recallScore: null,
          feynmanRating: null,
        },
      ],
      TODAY,
    );

    // 1 prep / 3 active = 33% -> warning
    expect(res.prepRatio).toBe(33);
    expect(res.isWarning).toBe(true);
  });

  it('does not warn when PREP is <= 20%', () => {
    const res = computePrepStudyBalance(
      [
        {
          id: '1',
          date: TODAY,
          orderInDay: 1,
          lessonId: 'les-core',
          sessionType: 'PREP',
          status: 'COMPLETED',
          recallScore: null,
          feynmanRating: null,
        },
        {
          id: '2',
          date: TODAY,
          orderInDay: 2,
          lessonId: 'les-core',
          sessionType: 'DEEP_STUDY',
          status: 'COMPLETED',
          recallScore: 85,
          feynmanRating: 'CLEAR',
        },
        {
          id: '3',
          date: TODAY,
          orderInDay: 3,
          lessonId: 'les-core',
          sessionType: 'SPACED_REVIEW',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
        {
          id: '4',
          date: TODAY,
          orderInDay: 4,
          lessonId: 'les-core',
          sessionType: 'DEEP_STUDY',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
        {
          id: '5',
          date: TODAY,
          orderInDay: 5,
          lessonId: 'les-core',
          sessionType: 'AUDIO_PRIME',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
      ],
      TODAY,
    );

    expect(res.prepRatio).toBe(20);
    expect(res.isWarning).toBe(false);
  });
});

describe('computeSubjectReadiness', () => {
  it('weights HIGH_CORE lessons more heavily than LOW_SUPPLEMENT lessons', () => {
    const lessons: Lesson[] = [
      {
        id: 'l1',
        subjectId: 'sub-a',
        orderIndex: 1,
        title: 'Core',
        weight: 'HIGH_CORE', // weight 3
        estimatedBlocks: 2,
        status: 'MASTERED', // 100%
        repetitionStage: 3,
        nextReviewDate: null,
      },
      {
        id: 'l2',
        subjectId: 'sub-a',
        orderIndex: 2,
        title: 'Supp',
        weight: 'LOW_SUPPLEMENT', // weight 1
        estimatedBlocks: 1,
        status: 'NOT_STARTED', // 0%
        repetitionStage: 0,
        nextReviewDate: null,
      },
    ];

    expect(computeSubjectReadiness(lessons, 'sub-a')).toBe(75);
  });
});

describe('runDynamicReplan', () => {
  it('preserves completed and skipped sessions while rebuilding planned ones', () => {
    const state = createBaseState({
      sessions: [
        {
          id: 'done-1',
          date: TODAY,
          orderInDay: 1,
          lessonId: 'les-core',
          sessionType: 'DEEP_STUDY',
          status: 'COMPLETED',
          recallScore: 90,
          feynmanRating: 'CLEAR',
        },
        {
          id: 'skip-1',
          date: TODAY,
          orderInDay: 2,
          lessonId: 'les-low',
          sessionType: 'PREP',
          status: 'SKIPPED',
          recallScore: null,
          feynmanRating: null,
        },
        {
          id: 'old-planned',
          date: addDays(TODAY, 2),
          orderInDay: 1,
          lessonId: 'les-core',
          sessionType: 'DEEP_STUDY',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
      ],
    });

    const { sessions } = runDynamicReplan(state, {
      todayIso: TODAY,
      now: new Date(2026, 11, 26, 14, 0, 0),
    });

    expect(sessions.some((s) => s.id === 'done-1')).toBe(true);
    expect(sessions.some((s) => s.id === 'skip-1')).toBe(true);
    expect(sessions.some((s) => s.id === 'old-planned')).toBe(false);
  });

  it('enforces sleep cutoff by scheduling new blocks starting tomorrow', () => {
    const state = createBaseState();
    const lateNight = new Date(2026, 11, 26, 21, 30, 0); // past 21:00 cutoff

    const { sessions, report } = runDynamicReplan(state, {
      todayIso: TODAY,
      now: lateNight,
    });

    expect(report.sleepCutoffAdjusted).toBe(true);
    expect(sessions.every((s) => s.date >= addDays(TODAY, 1))).toBe(true);
  });

  it('detects overload and suggests trimming LOW_SUPPLEMENT lessons', () => {
    const profile = createBaseProfile();
    // Make capacity zero except 1 block total
    for (const day of Object.keys(profile.weeklyCapacity) as Array<
      keyof typeof profile.weeklyCapacity
    >) {
      profile.weeklyCapacity[day] = { maxSessions: 0, isBusyDay: true };
    }
    profile.dailyOverrides = [{ date: addDays(TODAY, 1), maxSessions: 1 }];

    const state = createBaseState({ scheduleProfile: profile });
    const { report } = runDynamicReplan(state, {
      todayIso: TODAY,
      now: new Date(2026, 11, 26, 10, 0, 0),
    });

    expect(report.overloadCount).toBeGreaterThan(0);
    expect(report.suggestedTrimLessonIds).toContain('les-low');
  });

  it('interleaves subjects when a day has more than 2 sessions', () => {
    const state = createBaseState({
      lessons: [
        {
          id: 'l-a1',
          subjectId: 'sub-a',
          orderIndex: 1,
          title: 'A1',
          weight: 'HIGH_CORE',
          estimatedBlocks: 2,
          status: 'PREPARED',
          repetitionStage: 0,
          nextReviewDate: null,
        },
        {
          id: 'l-b1',
          subjectId: 'sub-b',
          orderIndex: 1,
          title: 'B1',
          weight: 'HIGH_CORE',
          estimatedBlocks: 2,
          status: 'PREPARED',
          repetitionStage: 0,
          nextReviewDate: null,
        },
      ],
    });

    const { sessions } = runDynamicReplan(state, {
      todayIso: TODAY,
      now: new Date(2026, 11, 26, 9, 0, 0),
    });

    const byDate = new Map<string, typeof sessions>();
    for (const s of sessions) {
      const list = byDate.get(s.date) ?? [];
      list.push(s);
      byDate.set(s.date, list);
    }

    for (const [, list] of byDate.entries()) {
      if (list.length > 2) {
        const lessonToSub = new Map(state.lessons.map((l) => [l.id, l.subjectId]));
        for (let i = 1; i < list.length; i++) {
          const prevSub = lessonToSub.get(list[i - 1].lessonId);
          const currSub = lessonToSub.get(list[i].lessonId);
          expect(currSub).not.toBe(prevSub);
        }
      }
    }
  });
});

describe('applySessionCompletion (Active Recall Gate & Spaced Repetition)', () => {
  it('never marks a lesson PROCESSED after AUDIO_PRIME alone', () => {
    const state = createBaseState({
      sessions: [
        {
          id: 'aud-1',
          date: TODAY,
          orderInDay: 1,
          lessonId: 'les-core',
          sessionType: 'AUDIO_PRIME',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
      ],
    });

    const next = applySessionCompletion(
      state,
      'aud-1',
      { recallScore: null, feynmanRating: null },
      TODAY,
    );

    const lesson = next.lessons.find((l) => l.id === 'les-core')!;
    expect(lesson.status).toBe('PREPARED');
    expect(lesson.nextReviewDate).toBeNull();
  });

  it('transitions NOT_STARTED lesson to PREPARED after PREP session', () => {
    const state = createBaseState({
      sessions: [
        {
          id: 'prep-1',
          date: TODAY,
          orderInDay: 1,
          lessonId: 'les-low',
          sessionType: 'PREP',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
      ],
    });

    const next = applySessionCompletion(
      state,
      'prep-1',
      { recallScore: null, feynmanRating: null },
      TODAY,
    );

    const lesson = next.lessons.find((l) => l.id === 'les-low')!;
    expect(lesson.status).toBe('PREPARED');
  });

  it('marks lesson NEEDS_REVIEW (+1 day) on CONFUSED or recallScore < 60', () => {
    const state = createBaseState({
      sessions: [
        {
          id: 's1',
          date: TODAY,
          orderInDay: 1,
          lessonId: 'les-core',
          sessionType: 'DEEP_STUDY',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
      ],
    });

    const next = applySessionCompletion(
      state,
      's1',
      { recallScore: 45, feynmanRating: 'CONFUSED' },
      TODAY,
    );

    const lesson = next.lessons.find((l) => l.id === 'les-core')!;
    expect(lesson.status).toBe('NEEDS_REVIEW');
    expect(lesson.nextReviewDate).toBe(addDays(TODAY, 1));
  });

  it('advances spaced repetition stages (+1, +3, +7) across separate days on CLEAR / >= 80%', () => {
    let state = createBaseState({
      lessons: [
        {
          id: 'les-single',
          subjectId: 'sub-a',
          orderIndex: 1,
          title: 'Single block lesson',
          weight: 'HIGH_CORE',
          estimatedBlocks: 1,
          status: 'PREPARED',
          repetitionStage: 0,
          nextReviewDate: null,
        },
      ],
      sessions: [
        {
          id: 's1',
          date: TODAY,
          orderInDay: 1,
          lessonId: 'les-single',
          sessionType: 'DEEP_STUDY',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
      ],
    });

    // Day 0: Stage 0 -> 1 (+1 day)
    state = applySessionCompletion(
      state,
      's1',
      { recallScore: 85, feynmanRating: 'CLEAR' },
      TODAY,
    );
    let lesson = state.lessons.find((l) => l.id === 'les-single')!;
    expect(lesson.repetitionStage).toBe(1);
    expect(lesson.status).toBe('PROCESSED');
    expect(lesson.nextReviewDate).toBe(addDays(TODAY, 1));

    // Day +1: Stage 1 -> 2 (+3 days)
    const day1 = addDays(TODAY, 1);
    state.sessions.push({
      id: 's2',
      date: day1,
      orderInDay: 1,
      lessonId: 'les-single',
      sessionType: 'SPACED_REVIEW',
      status: 'PLANNED',
      recallScore: null,
      feynmanRating: null,
    });
    state = applySessionCompletion(
      state,
      's2',
      { recallScore: 90, feynmanRating: null },
      day1,
    );
    lesson = state.lessons.find((l) => l.id === 'les-single')!;
    expect(lesson.repetitionStage).toBe(2);
    expect(lesson.status).toBe('PROCESSED');
    expect(lesson.nextReviewDate).toBe(addDays(day1, 3));

    // Day +4: Stage 2 -> 3 (+7 days, MASTERED)
    const day4 = addDays(day1, 3);
    state.sessions.push({
      id: 's3',
      date: day4,
      orderInDay: 1,
      lessonId: 'les-single',
      sessionType: 'SPACED_REVIEW',
      status: 'PLANNED',
      recallScore: null,
      feynmanRating: null,
    });
    state = applySessionCompletion(
      state,
      's3',
      { recallScore: null, feynmanRating: 'CLEAR' },
      day4,
    );
    lesson = state.lessons.find((l) => l.id === 'les-single')!;
    expect(lesson.repetitionStage).toBe(3);
    expect(lesson.status).toBe('MASTERED');
    expect(lesson.nextReviewDate).toBe(addDays(day4, 7));
  });

  it('prevents advancing Spaced Repetition stage more than once on the same day', () => {
    let state = createBaseState({
      lessons: [
        {
          id: 'les-single',
          subjectId: 'sub-a',
          orderIndex: 1,
          title: 'Single block lesson',
          weight: 'HIGH_CORE',
          estimatedBlocks: 1,
          status: 'PREPARED',
          repetitionStage: 0,
          nextReviewDate: null,
        },
      ],
      sessions: [
        {
          id: 's1',
          date: TODAY,
          orderInDay: 1,
          lessonId: 'les-single',
          sessionType: 'DEEP_STUDY',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
        {
          id: 's2',
          date: TODAY,
          orderInDay: 2,
          lessonId: 'les-single',
          sessionType: 'SPACED_REVIEW',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
      ],
    });

    state = applySessionCompletion(state, 's1', { recallScore: 90, feynmanRating: 'CLEAR' }, TODAY);
    state = applySessionCompletion(state, 's2', { recallScore: 95, feynmanRating: 'CLEAR' }, TODAY);

    const lesson = state.lessons.find((l) => l.id === 'les-single')!;
    expect(lesson.repetitionStage).toBe(1);
    expect(lesson.status).toBe('PROCESSED');
    expect(lesson.reviewHistory).toHaveLength(2);
  });

  it('keeps multi-block lesson PREPARED until all estimatedBlocks finish and replans only remaining blocks', () => {
    let state = createBaseState({
      lessons: [
        {
          id: 'les-4',
          subjectId: 'sub-a',
          orderIndex: 1,
          title: 'Szociológia I. (35 oldal)',
          weight: 'HIGH_CORE',
          estimatedBlocks: 4,
          status: 'PREPARED',
          repetitionStage: 0,
          nextReviewDate: null,
        },
      ],
      sessions: [
        {
          id: 'd1',
          date: TODAY,
          orderInDay: 1,
          lessonId: 'les-4',
          sessionType: 'DEEP_STUDY',
          status: 'PLANNED',
          recallScore: null,
          feynmanRating: null,
        },
      ],
    });

    // Finish 1 of 4 DEEP_STUDY blocks with CLEAR
    state = applySessionCompletion(
      state,
      'd1',
      { recallScore: 88, feynmanRating: 'CLEAR' },
      TODAY,
    );

    const lesson = state.lessons.find((l) => l.id === 'les-4')!;
    expect(lesson.status).toBe('PREPARED');
    expect(lesson.repetitionStage).toBe(0);
    expect(lesson.nextReviewDate).toBeNull();
    expect(lesson.reviewHistory).toHaveLength(1);

    // Dynamic Replan should schedule ONLY the remaining 3 DEEP_STUDY blocks
    const { sessions } = runDynamicReplan(state, {
      todayIso: TODAY,
      now: new Date(2026, 11, 26, 12, 0, 0),
    });
    const plannedRemaining = sessions.filter(
      (s) => s.lessonId === 'les-4' && s.sessionType === 'DEEP_STUDY' && s.status === 'PLANNED',
    );
    expect(plannedRemaining).toHaveLength(3);
  });
});
