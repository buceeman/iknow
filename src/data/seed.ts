import type { AppState, Lesson, MaterialAsset } from '../types/models';
import { MATERIAL_TYPES, getRecommendedMaterialTypes } from '../lib/constants';
import { addDays, toISODate } from '../lib/dateUtils';

function buildMaterialsForLesson(
  lesson: Lesson,
  overrides: Partial<Record<MaterialAsset['type'], Partial<MaterialAsset>>> = {},
): MaterialAsset[] {
  const recommended = getRecommendedMaterialTypes(lesson.weight);
  return MATERIAL_TYPES.map((type) => {
    const isRecommended = recommended.includes(type);
    const custom = overrides[type];
    const base: MaterialAsset = {
      id: `mat-${lesson.id}-${type}`,
      lessonId: lesson.id,
      type,
      status: custom?.status ?? (isRecommended ? 'MISSING' : 'SKIPPED_BY_WEIGHT'),
      resourceLinkOrNote: custom?.resourceLinkOrNote ?? '',
      ...(type === 'EXPLANATION_PDF'
        ? {
            qualityChecklist: custom?.qualityChecklist ?? {
              hasOutline: false,
              hasBlockSummaries: false,
              hasGlossary: false,
              hasCheckQuestions: false,
            },
          }
        : {}),
    };
    return base;
  });
}

export function createSeedState(): AppState {
  const today = toISODate(new Date());

  const subjects = [
    {
      id: 'sub-szocpol',
      name: 'Szociálpolitika II.',
      examDate: addDays(today, 11),
      color: '#0F766E',
      priority: 5,
    },
    {
      id: 'sub-jog',
      name: 'Közigazgatási jog',
      examDate: addDays(today, 16),
      color: '#1D4ED8',
      priority: 4,
    },
    {
      id: 'sub-stat',
      name: 'Alkalmazott statisztika',
      examDate: addDays(today, 22),
      color: '#B45309',
      priority: 3,
    },
  ];

  const lessons: Lesson[] = [
    {
      id: 'les-1',
      subjectId: 'sub-szocpol',
      orderIndex: 1,
      title: '1. előadás: A jóléti állam modelljei',
      weight: 'HIGH_CORE',
      estimatedBlocks: 2,
      status: 'MASTERED',
      repetitionStage: 3,
      nextReviewDate: addDays(today, 4),
    },
    {
      id: 'les-2',
      subjectId: 'sub-szocpol',
      orderIndex: 2,
      title: '2. előadás: Nyugdíjrendszerek és fenntarthatóság',
      weight: 'HIGH_CORE',
      estimatedBlocks: 3,
      status: 'PROCESSED',
      repetitionStage: 1,
      nextReviewDate: today,
    },
    {
      id: 'les-3',
      subjectId: 'sub-szocpol',
      orderIndex: 3,
      title: '3. előadás: Családtámogatások és juttatások',
      weight: 'HIGH_CORE',
      estimatedBlocks: 2,
      status: 'PREPARED',
      repetitionStage: 0,
      nextReviewDate: null,
    },
    {
      id: 'les-4',
      subjectId: 'sub-szocpol',
      orderIndex: 4,
      title: '4. előadás: Lakáspolitika nemzetközi kitekintéssel',
      weight: 'LOW_SUPPLEMENT',
      estimatedBlocks: 1,
      status: 'NOT_STARTED',
      repetitionStage: 0,
      nextReviewDate: null,
    },
    {
      id: 'les-5',
      subjectId: 'sub-jog',
      orderIndex: 1,
      title: '1. előadás: Közigazgatási alapelvek és hatáskörök',
      weight: 'HIGH_CORE',
      estimatedBlocks: 2,
      status: 'NEEDS_REVIEW',
      repetitionStage: 1,
      nextReviewDate: today,
    },
    {
      id: 'les-6',
      subjectId: 'sub-jog',
      orderIndex: 2,
      title: '2. előadás: Hatósági eljárás és jogorvoslat (Ákr.)',
      weight: 'HIGH_CORE',
      estimatedBlocks: 3,
      status: 'PREPARED',
      repetitionStage: 0,
      nextReviewDate: null,
    },
    {
      id: 'les-7',
      subjectId: 'sub-jog',
      orderIndex: 3,
      title: '3. előadás: Önkormányzati rendeletalkotás',
      weight: 'MEDIUM',
      estimatedBlocks: 2,
      status: 'NOT_STARTED',
      repetitionStage: 0,
      nextReviewDate: null,
    },
    {
      id: 'les-8',
      subjectId: 'sub-stat',
      orderIndex: 1,
      title: '1. előadás: Hipotézisvizsgálat és szignifikancia',
      weight: 'HIGH_CORE',
      estimatedBlocks: 2,
      status: 'PREPARED',
      repetitionStage: 0,
      nextReviewDate: null,
    },
    {
      id: 'les-9',
      subjectId: 'sub-stat',
      orderIndex: 2,
      title: '2. előadás: Lineáris regresszió értelmezése',
      weight: 'MEDIUM',
      estimatedBlocks: 2,
      status: 'NOT_STARTED',
      repetitionStage: 0,
      nextReviewDate: null,
    },
  ];

  const materials: MaterialAsset[] = [
    ...buildMaterialsForLesson(lessons[0], {
      EXPLANATION_PDF: {
        status: 'READY',
        resourceLinkOrNote: 'szocpol_01_joleit_allam.pdf',
        qualityChecklist: {
          hasOutline: true,
          hasBlockSummaries: true,
          hasGlossary: true,
          hasCheckQuestions: true,
        },
      },
      FLASHCARDS_QUIZ: { status: 'READY', resourceLinkOrNote: 'NotebookLM Kártyák (24 db)' },
      MINDMAP: { status: 'READY', resourceLinkOrNote: 'Esping-Andersen 3 modellje' },
      AUDIO_OVERVIEW: { status: 'READY', resourceLinkOrNote: '12 perces összefoglaló' },
    }),
    ...buildMaterialsForLesson(lessons[1], {
      EXPLANATION_PDF: {
        status: 'READY',
        resourceLinkOrNote: 'szocpol_02_nyugdij.pdf',
        qualityChecklist: {
          hasOutline: true,
          hasBlockSummaries: true,
          hasGlossary: true,
          hasCheckQuestions: true,
        },
      },
      FLASHCARDS_QUIZ: { status: 'READY', resourceLinkOrNote: 'Quizlet / Anki 30 kártya' },
      MINDMAP: { status: 'READY', resourceLinkOrNote: 'Felosztó-kirovó vs tőkefedezeti' },
      AUDIO_OVERVIEW: { status: 'READY', resourceLinkOrNote: 'NotebookLM Deep Dive (14 perc)' },
    }),
    ...buildMaterialsForLesson(lessons[2], {
      EXPLANATION_PDF: {
        status: 'READY',
        resourceLinkOrNote: 'szocpol_03_csalad.pdf',
        qualityChecklist: {
          hasOutline: true,
          hasBlockSummaries: true,
          hasGlossary: false,
          hasCheckQuestions: true,
        },
      },
      FLASHCARDS_QUIZ: { status: 'READY', resourceLinkOrNote: 'Kvíz (15 kérdés)' },
      MINDMAP: { status: 'MISSING' },
      AUDIO_OVERVIEW: { status: 'READY', resourceLinkOrNote: 'Séta közbeni audió (9 perc)' },
    }),
    ...buildMaterialsForLesson(lessons[3]),
    ...buildMaterialsForLesson(lessons[4], {
      EXPLANATION_PDF: {
        status: 'READY',
        resourceLinkOrNote: 'kozig_01_alapelvek.pdf',
        qualityChecklist: {
          hasOutline: true,
          hasBlockSummaries: true,
          hasGlossary: true,
          hasCheckQuestions: true,
        },
      },
      FLASHCARDS_QUIZ: { status: 'READY', resourceLinkOrNote: 'Alapelvek kártyacsomag' },
      MINDMAP: { status: 'MISSING' },
      AUDIO_OVERVIEW: { status: 'READY', resourceLinkOrNote: '10 perces összefoglaló' },
    }),
    ...buildMaterialsForLesson(lessons[5], {
      EXPLANATION_PDF: {
        status: 'READY',
        resourceLinkOrNote: 'kozig_02_akr.pdf',
        qualityChecklist: {
          hasOutline: true,
          hasBlockSummaries: true,
          hasGlossary: true,
          hasCheckQuestions: true,
        },
      },
      FLASHCARDS_QUIZ: { status: 'READY', resourceLinkOrNote: 'Határidők kártya (18 db)' },
      MINDMAP: { status: 'READY', resourceLinkOrNote: 'Eljárási folyamatábra' },
      AUDIO_OVERVIEW: { status: 'MISSING' },
    }),
    ...buildMaterialsForLesson(lessons[6]),
    ...buildMaterialsForLesson(lessons[7], {
      EXPLANATION_PDF: {
        status: 'READY',
        resourceLinkOrNote: 'stat_01_hipotezis.pdf',
        qualityChecklist: {
          hasOutline: true,
          hasBlockSummaries: true,
          hasGlossary: true,
          hasCheckQuestions: true,
        },
      },
      FLASHCARDS_QUIZ: { status: 'READY', resourceLinkOrNote: 'p-érték és első/másodfajú hiba' },
      MINDMAP: { status: 'MISSING' },
      AUDIO_OVERVIEW: { status: 'MISSING' },
    }),
    ...buildMaterialsForLesson(lessons[8]),
  ];

  const yesterday = addDays(today, -1);

  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    subjects,
    lessons,
    materials,
    scheduleProfile: {
      weeklyCapacity: {
        MON: { maxSessions: 2, isBusyDay: true },
        TUE: { maxSessions: 3, isBusyDay: false },
        WED: { maxSessions: 2, isBusyDay: true },
        THU: { maxSessions: 4, isBusyDay: false },
        FRI: { maxSessions: 3, isBusyDay: false },
        SAT: { maxSessions: 5, isBusyDay: false },
        SUN: { maxSessions: 4, isBusyDay: false },
      },
      dailyOverrides: [],
      pomodoroConfig: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
      },
      sleepCutoffTime: '21:00',
    },
    sessions: [
      {
        id: 'ses-prev-1',
        date: yesterday,
        orderInDay: 1,
        lessonId: 'les-2',
        sessionType: 'DEEP_STUDY',
        status: 'COMPLETED',
        recallScore: 84,
        feynmanRating: 'CLEAR',
      },
      {
        id: 'ses-prev-2',
        date: yesterday,
        orderInDay: 2,
        lessonId: 'les-5',
        sessionType: 'DEEP_STUDY',
        status: 'COMPLETED',
        recallScore: 52,
        feynmanRating: 'CONFUSED',
      },
      {
        id: 'ses-prev-3',
        date: yesterday,
        orderInDay: 3,
        lessonId: 'les-3',
        sessionType: 'PREP',
        status: 'COMPLETED',
        recallScore: null,
        feynmanRating: null,
      },
      {
        id: 'ses-today-1',
        date: today,
        orderInDay: 1,
        lessonId: 'les-3',
        sessionType: 'AUDIO_PRIME',
        status: 'PLANNED',
        recallScore: null,
        feynmanRating: null,
      },
      {
        id: 'ses-today-2',
        date: today,
        orderInDay: 2,
        lessonId: 'les-3',
        sessionType: 'DEEP_STUDY',
        status: 'PLANNED',
        recallScore: null,
        feynmanRating: null,
      },
      {
        id: 'ses-today-3',
        date: today,
        orderInDay: 3,
        lessonId: 'les-5',
        sessionType: 'SPACED_REVIEW',
        status: 'PLANNED',
        recallScore: null,
        feynmanRating: null,
      },
      {
        id: 'ses-today-4',
        date: today,
        orderInDay: 4,
        lessonId: 'les-2',
        sessionType: 'SPACED_REVIEW',
        status: 'PLANNED',
        recallScore: null,
        feynmanRating: null,
      },
    ],
  };
}
