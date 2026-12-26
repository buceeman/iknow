import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Headphones,
  Layers,
  Network,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppState,
  FeynmanRating,
  MaterialType,
  StudySession,
} from '../types/models';
import {
  FEYNMAN_LABELS,
  MATERIAL_LABELS,
  SESSION_TYPE_LABELS,
} from '../lib/constants';
import {
  playCompleteChime,
  playPhaseChime,
  unlockAudio,
} from '../lib/audioChime';
import { getCompletedDeepStudyCount } from '../lib/scheduler';

interface FocusPlayerProps {
  state: AppState;
  activeSession: StudySession | null;
  todayIso: string;
  onExit: () => void;
  onCompleteWithGate: (
    sessionId: string,
    payload: { recallScore: number | null; feynmanRating: FeynmanRating | null },
  ) => void;
  onUpdateLessonNotes: (
    lessonId: string,
    patch: {
      feynmanNotes?: string;
      cornellCues?: string;
      cornellSummary?: string;
      progressBookmark?: string;
    },
  ) => void;
  onSelectSession: (session: StudySession) => void;
}

const SOUND_STORAGE_KEY = 'oxipo_sound_enabled';
const DEFAULT_TITLE = 'OxIPO — Vizsgafelkészítő és Tanulásgyorsító Rendszer';

const MATERIAL_ICONS: Record<MaterialType, typeof FileText> = {
  EXPLANATION_PDF: FileText,
  FLASHCARDS_QUIZ: Layers,
  MINDMAP: Network,
  AUDIO_OVERVIEW: Headphones,
};

interface StudyPhase {
  index: number;
  shortLabel: string;
  title: string;
  percent: string;
  prompt: string;
  accent: string;
}

const PQRST_PHASES: StudyPhase[] = [
  {
    index: 0,
    shortLabel: 'Preview',
    title: '1. fázis — Preview & Question',
    percent: 'első 20%',
    prompt:
      'Fusd át a tematikát, a blokk-összefoglalókat és olvasd el az ellenőrző kérdéseket. Ne olvasd még a fő szöveget!',
    accent: 'text-sky-700 bg-sky-50 border-sky-200',
  },
  {
    index: 1,
    shortLabel: 'Read',
    title: '2. fázis — Read',
    percent: 'középső 50%',
    prompt:
      'Olvasd el a blokkokat a kérdésekre keresve a választ. Csak a blokk végén emelj ki, maximum a szöveg 10–15%-át!',
    accent: 'text-teal-800 bg-teal-50 border-teal-200',
  },
  {
    index: 2,
    shortLabel: 'Recite',
    title: '3. fázis — Self-Recitation',
    percent: 'utolsó 30%',
    prompt:
      'Csukd be a jegyzetet, és mondd fel vagy írd le emlékezetből a választ az ellenőrző kérdésekre!',
    accent: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
];

const RETRIEVAL_FIRST_PHASES: StudyPhase[] = [
  {
    index: 0,
    shortLabel: 'Recall',
    title: '1. fázis — Felidézés fejből (Nincs újraolvasás!)',
    percent: 'első 30%',
    prompt:
      'Nyitott jegyzet nélkül írd le a Feynman-lapra mindazt, amire emlékszel: fő fogalmak, összefüggések, ábrák.',
    accent: 'text-amber-800 bg-amber-50 border-amber-200',
  },
  {
    index: 1,
    shortLabel: 'Check',
    title: '2. fázis — Ellenőrzés & Tanulókártyák',
    percent: 'középső 50%',
    prompt:
      'Most nézd meg a kvízt/kártyákat vagy a jegyzetet, és jelöld be pontosan, hol voltak hiányosságok vagy tévesztések.',
    accent: 'text-teal-800 bg-teal-50 border-teal-200',
  },
  {
    index: 2,
    shortLabel: 'Patch',
    title: '3. fázis — Hiánypótló összegzés',
    percent: 'utolsó 20%',
    prompt:
      'Egészítsd ki a Feynman-lapodat a hiányzó részletekkel, és fogalmazd meg saját szavaiddal 2–3 mondatban!',
    accent: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
];

function getPhaseIndex(
  secondsLeft: number,
  totalSeconds: number,
  isRetrievalFirst: boolean,
): number {
  const elapsed = Math.max(0, totalSeconds - secondsLeft);
  const progress = Math.min(1, totalSeconds > 0 ? elapsed / totalSeconds : 0);
  if (isRetrievalFirst) {
    if (progress < 0.3) return 0;
    if (progress < 0.8) return 1;
    return 2;
  }
  if (progress < 0.2) return 0;
  if (progress < 0.7) return 1;
  return 2;
}

function loadSoundPreference(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function FocusPlayer({
  state,
  activeSession,
  todayIso,
  onExit,
  onCompleteWithGate,
  onUpdateLessonNotes,
  onSelectSession,
}: FocusPlayerProps) {
  const focusMinutes = state.scheduleProfile.pomodoroConfig.focusMinutes;
  const shortBreak = state.scheduleProfile.pomodoroConfig.shortBreakMinutes;
  const longBreak = state.scheduleProfile.pomodoroConfig.longBreakMinutes;

  const isRetrievalFirst = activeSession?.sessionType === 'SPACED_REVIEW';
  const activePhases = isRetrievalFirst ? RETRIEVAL_FIRST_PHASES : PQRST_PHASES;

  const focusTotalSeconds = focusMinutes * 60;

  const [mode, setMode] = useState<'FOCUS' | 'BREAK'>('FOCUS');
  const [completedBlocks, setCompletedBlocks] = useState(() =>
    state.sessions.filter(
      (s) =>
        s.date === todayIso &&
        s.status === 'COMPLETED' &&
        (s.sessionType === 'DEEP_STUDY' || s.sessionType === 'SPACED_REVIEW'),
    ).length,
  );
  const [secondsLeft, setSecondsLeft] = useState(focusTotalSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundPreference());
  const [phaseBanner, setPhaseBanner] = useState<string | null>(null);

  // Active Recall Gate modal
  const [showGate, setShowGate] = useState(false);
  const [recallScore, setRecallScore] = useState<string>('');
  const [feynman, setFeynman] = useState<FeynmanRating | null>(null);

  // Drift-free targetEndTime refs
  const targetEndTimeRef = useRef<number | null>(null);
  const lastPhaseRef = useRef<number>(0);
  const prevSessionIdRef = useRef<string | null>(activeSession?.id ?? null);

  const getModeDurationSeconds = useCallback(
    (targetMode: 'FOCUS' | 'BREAK', blocksCount: number) => {
      if (targetMode === 'FOCUS') return focusMinutes * 60;
      return (blocksCount > 0 && blocksCount % 4 === 0 ? longBreak : shortBreak) * 60;
    },
    [focusMinutes, shortBreak, longBreak],
  );

  const totalSeconds = getModeDurationSeconds(mode, completedBlocks);

  const resetTimer = useCallback(
    (targetMode: 'FOCUS' | 'BREAK' = mode, blocksCount = completedBlocks) => {
      targetEndTimeRef.current = null;
      setIsRunning(false);
      setSecondsLeft(getModeDurationSeconds(targetMode, blocksCount));
      lastPhaseRef.current = 0;
      setPhaseBanner(null);
    },
    [mode, completedBlocks, getModeDurationSeconds],
  );

  const switchMode = useCallback(
    (nextMode: 'FOCUS' | 'BREAK') => {
      setMode(nextMode);
      resetTimer(nextMode, completedBlocks);
    },
    [completedBlocks, resetTimer],
  );

  const toggleRunning = useCallback(() => {
    if (isRunning) {
      // Pause: lock exact remaining seconds from targetEndTime (outside updater for Strict Mode safety)
      if (targetEndTimeRef.current !== null) {
        const remaining = Math.max(
          0,
          Math.ceil((targetEndTimeRef.current - Date.now()) / 1000),
        );
        setSecondsLeft(remaining);
        targetEndTimeRef.current = null;
      }
      setIsRunning(false);
      return;
    }

    // Start / resume
    unlockAudio();
    const baseSeconds = secondsLeft > 0 ? secondsLeft : totalSeconds;
    if (secondsLeft <= 0) {
      setSecondsLeft(baseSeconds);
      lastPhaseRef.current = 0;
    }
    targetEndTimeRef.current = Date.now() + baseSeconds * 1000;
    setIsRunning(true);
  }, [isRunning, secondsLeft, totalSeconds]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      if (next) {
        unlockAudio();
        playPhaseChime();
      }
      return next;
    });
  }, []);

  // Reset when user selects a different session
  useEffect(() => {
    const nextId = activeSession?.id ?? null;
    if (prevSessionIdRef.current !== nextId) {
      prevSessionIdRef.current = nextId;
      targetEndTimeRef.current = null;
      lastPhaseRef.current = 0;
    }
  }, [activeSession?.id]);

  // Drift-free timer loop based on Date.now() + targetEndTime
  useEffect(() => {
    if (!isRunning || targetEndTimeRef.current === null) return;

    const tick = () => {
      const target = targetEndTimeRef.current;
      if (target === null) return;

      const remaining = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setSecondsLeft(remaining);

      // Detect PQRST / Retrieval-First phase transition in FOCUS mode
      if (mode === 'FOCUS' && remaining > 0) {
        const nextPhase = getPhaseIndex(remaining, totalSeconds, isRetrievalFirst);
        if (nextPhase > lastPhaseRef.current) {
          lastPhaseRef.current = nextPhase;
          if (soundEnabled) {
            playPhaseChime();
          }
          const phase = activePhases[nextPhase];
          setPhaseBanner(`Fázisváltás: ${phase.title}`);
          window.setTimeout(() => {
            setPhaseBanner((curr) =>
              curr === `Fázisváltás: ${phase.title}` ? null : curr,
            );
          }, 4500);
        }
      }

      if (remaining <= 0) {
        targetEndTimeRef.current = null;
        setIsRunning(false);
        if (soundEnabled) {
          playCompleteChime();
        }
        if (mode === 'FOCUS') {
          setCompletedBlocks((b) => b + 1);
          setShowGate(true);
        } else {
          setMode('FOCUS');
          setSecondsLeft(focusMinutes * 60);
          lastPhaseRef.current = 0;
        }
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isRunning, mode, totalSeconds, soundEnabled, focusMinutes, isRetrievalFirst, activePhases]);

  // Update browser tab title with live countdown while running
  const phaseIndex = getPhaseIndex(secondsLeft, totalSeconds, isRetrievalFirst);
  const currentPhase = activePhases[phaseIndex];
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  useEffect(() => {
    if (!activeSession || !isRunning) {
      document.title = DEFAULT_TITLE;
      return;
    }
    const label = mode === 'FOCUS' ? currentPhase.shortLabel : 'Szünet';
    document.title = `${mins}:${secs} • ${label} — OxIPO`;
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [activeSession, isRunning, mode, currentPhase.shortLabel, mins, secs]);

  // Keyboard shortcuts: Space (start/pause), R (reset)
  useEffect(() => {
    if (!activeSession || showGate) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggleRunning();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        resetTimer();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSession, showGate, toggleRunning, resetTimer]);

  const plannedSessions = state.sessions
    .filter(
      (s) =>
        s.status === 'PLANNED' &&
        (s.sessionType === 'DEEP_STUDY' || s.sessionType === 'SPACED_REVIEW'),
    )
    .slice(0, 6);

  if (!activeSession) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-8 animate-fade-in">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Fókusz Mód (PQRST + Cornell)
          </h1>
          <p className="mt-1.5 text-sm text-stone-500">
            Válassz egy aktív tanulási vagy ismétlő blokkot a Pomodoro időzítő elindításához.
          </p>
        </div>

        <div className="space-y-2.5">
          {plannedSessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
              Nincs aktív tervezett blokk. Futtass Újratervezést a Napi Irányítópulton.
            </div>
          ) : (
            plannedSessions.map((s) => {
              const lesson = state.lessons.find((l) => l.id === s.lessonId);
              const subject = lesson
                ? state.subjects.find((sub) => sub.id === lesson.subjectId)
                : undefined;
              if (!lesson || !subject) return null;
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    resetTimer('FOCUS', completedBlocks);
                    setMode('FOCUS');
                    onSelectSession(s);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-stone-200 bg-white p-4 text-left transition hover:border-teal-400 hover:shadow-xs cursor-pointer"
                >
                  <div>
                    <span
                      className="text-xs font-semibold"
                      style={{ color: subject.color }}
                    >
                      {subject.name} • {SESSION_TYPE_LABELS[s.sessionType]}
                    </span>
                    <p className="font-bold text-stone-900">{lesson.title}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white">
                    <Play className="h-3.5 w-3.5 fill-current" /> Indítás
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  const lesson = state.lessons.find((l) => l.id === activeSession.lessonId);
  const subject = lesson
    ? state.subjects.find((s) => s.id === lesson.subjectId)
    : undefined;
  const lessonMaterials = state.materials.filter(
    (m) => m.lessonId === activeSession.lessonId && m.status !== 'SKIPPED_BY_WEIGHT',
  );

  const isMandatoryLongBreak = completedBlocks > 0 && completedBlocks % 4 === 0;
  const parsedScore =
    recallScore.trim() === ''
      ? null
      : Math.max(0, Math.min(100, Number(recallScore)));
  const canConfirmGate = parsedScore !== null || feynman !== null;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-2 animate-fade-in">
      {/* Minimal Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => {
            targetEndTimeRef.current = null;
            setIsRunning(false);
            onExit();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-stone-200/70 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Vissza</span>
        </button>

        <div className="flex items-center gap-3 text-xs font-semibold text-stone-500">
          <button
            id="btn-toggle-chime"
            type="button"
            onClick={toggleSound}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              soundEnabled
                ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                : 'border-stone-200 bg-white text-stone-500 hover:bg-stone-50'
            }`}
            title={
              soundEnabled
                ? 'Fázisváltási hangjelzés bekapcsolva'
                : 'Fázisváltási hangjelzés kikapcsolva'
            }
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {soundEnabled ? 'Hang be' : 'Hang ki'}
            </span>
          </button>

          <span>
            Befejezett blokkok:{' '}
            <strong className="text-stone-900">{completedBlocks}</strong>
          </span>
          {isMandatoryLongBreak && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">
              Kötelező {longBreak} p szünet!
            </span>
          )}
        </div>
      </div>

      {/* Phase Transition Banner */}
      {phaseBanner && (
        <div className="animate-fade-in flex items-center justify-center gap-2 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-900 shadow-xs">
          <Volume2 className="h-4 w-4 text-teal-700" />
          <span>{phaseBanner}</span>
        </div>
      )}

      {/* Main Focus Card */}
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xs sm:p-10">
        <div className="text-center">
          <p
            className="text-xs font-bold tracking-wider uppercase"
            style={{ color: subject?.color ?? '#0F766E' }}
          >
            {subject?.name} • {SESSION_TYPE_LABELS[activeSession.sessionType]}
          </p>
          <h1 className="mt-1 text-xl font-extrabold text-stone-900 sm:text-2xl">
            {lesson?.title}
          </h1>
          {lesson &&
            activeSession.sessionType === 'DEEP_STUDY' &&
            lesson.estimatedBlocks > 1 && (
              <p className="mt-1.5 inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-3 py-0.5 font-mono text-xs font-bold text-teal-800 tabular-nums">
                {Math.min(
                  lesson.estimatedBlocks,
                  getCompletedDeepStudyCount(state.sessions, lesson.id) + 1,
                )}
                /{lesson.estimatedBlocks}. feldolgozó blokk
              </p>
            )}

          {/* Timer mode pills */}
          <div className="mt-5 inline-flex rounded-full border border-stone-200 bg-stone-50 p-1">
            <button
              onClick={() => switchMode('FOCUS')}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                mode === 'FOCUS'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              Fókusz ({focusMinutes} p)
            </button>
            <button
              onClick={() => switchMode('BREAK')}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                mode === 'BREAK'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              {isMandatoryLongBreak
                ? `Hosszú szünet (${longBreak} p)`
                : `Szünet (${shortBreak} p)`}
            </button>
          </div>

          {/* Big Countdown */}
          <div className="my-8 font-mono text-7xl font-bold tracking-tight text-stone-900 tabular-nums sm:text-8xl">
            {mins}:{secs}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={toggleRunning}
              className="inline-flex items-center gap-2 rounded-2xl bg-teal-700 px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Pause className="h-4 w-4 fill-current" /> Szünet
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" /> Indítás
                </>
              )}
            </button>

            <button
              onClick={() => resetTimer()}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 cursor-pointer"
              title="Alaphelyzetbe állítás (R)"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              id="btn-finish-session-gate"
              onClick={() => {
                targetEndTimeRef.current = null;
                setIsRunning(false);
                setShowGate(true);
              }}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-3 text-sm font-bold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Blokk lezárása
            </button>
          </div>

          <p className="mt-3 text-[11px] text-stone-400">
            Gyorsbillentyűk: <kbd className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5 font-mono text-[10px]">Space</kbd> indítás/szünet •{' '}
            <kbd className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5 font-mono text-[10px]">R</kbd> alaphelyzet
          </p>
        </div>

        {/* PQRST / Retrieval-First Phase Bar */}
        {mode === 'FOCUS' && (
          <div className="mt-8 space-y-3 border-t border-stone-100 pt-6">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-stone-500 uppercase">
              <span>
                {isRetrievalFirst
                  ? 'Retrieval-First mód (Ismétlés)'
                  : 'PQRST + Cornell mód'}
              </span>
              <span>
                {isRetrievalFirst ? '30% / 50% / 20%' : '20% / 50% / 30%'}
              </span>
            </div>

            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
              <div
                className={`h-full transition-all ${
                  isRetrievalFirst ? 'bg-amber-500' : 'bg-sky-500'
                }`}
                style={{
                  width: isRetrievalFirst ? '30%' : '20%',
                  opacity: phaseIndex === 0 ? 1 : 0.45,
                }}
              />
              <div
                className="h-full bg-teal-600 transition-all"
                style={{ width: '50%', opacity: phaseIndex === 1 ? 1 : 0.45 }}
              />
              <div
                className="h-full bg-emerald-600 transition-all"
                style={{
                  width: isRetrievalFirst ? '20%' : '30%',
                  opacity: phaseIndex === 2 ? 1 : 0.45,
                }}
              />
            </div>

            <div className={`rounded-2xl border p-4 ${currentPhase.accent}`}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wide">
                  {currentPhase.title}
                </p>
                <span className="font-mono text-[11px] font-semibold opacity-80">
                  {currentPhase.percent}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-medium leading-relaxed">
                {currentPhase.prompt}
              </p>
            </div>

            <p className="text-center text-[11px] text-stone-500">
              Csendes környezet • Telefon néma • Szöveges zene nélkül • Jó megvilágítás (500–800 lux / természetes fény)
            </p>
          </div>
        )}

        {/* Break Recovery Guide (2. PPT, slide 8 & 3. PPT, slide 13) */}
        {mode === 'BREAK' && (
          <div className="mt-8 border-t border-stone-100 pt-6">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-center">
              <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-800">
                {isMandatoryLongBreak
                  ? `Hosszú rekreációs szünet (${longBreak} perc)`
                  : `Rövid frissítő szünet (${shortBreak} perc)`}
              </p>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-emerald-950">
                {isMandatoryLongBreak
                  ? 'Állj fel az asztaltól, sétálj egy kicsit vagy végezz rövid tornát, egyél könnyű falatot, igyál vizet és pihentesd a szemed!'
                  : 'Állj fel, nyújtózz meg, igyál egy pohár vizet, és nézz 20 másodpercig a távolba (szemtorna). Ne pörgess közösségi médiát!'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Built-in Cornell-layout Feynman Recall Sheet (1. PPT, slides 42–45) */}
      {lesson && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold tracking-wider text-stone-600 uppercase">
                Cornell + Feynman-lap (aktív felidézés)
              </h2>
              <p className="text-[11px] text-stone-500">
                Balra kulcskérdések, jobbra felidézés fejből, alul 3–5 mondatos összefoglaló — automatikusan mentve.
              </p>
            </div>
            <span className="text-[11px] font-mono text-stone-400">
              {((lesson.cornellCues ?? '') + (lesson.feynmanNotes ?? '') + (lesson.cornellSummary ?? '')).length} kar.
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-4 space-y-1">
              <label
                htmlFor="cornell-cues"
                className="block text-[11px] font-bold uppercase tracking-wider text-stone-500"
              >
                Kulcsszavak / Kérdések
              </label>
              <textarea
                id="cornell-cues"
                rows={5}
                value={lesson.cornellCues ?? ''}
                onChange={(e) =>
                  onUpdateLessonNotes(lesson.id, { cornellCues: e.target.value })
                }
                placeholder={'pl.\n• Mi a különbség?\n• Miért fontos?\n• 3 fő típus?'}
                className="w-full resize-y rounded-xl border border-stone-200 bg-amber-50/40 px-3 py-2 text-xs leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-8 space-y-1">
              <label
                htmlFor="feynman-scratchpad"
                className="block text-[11px] font-bold uppercase tracking-wider text-stone-500"
              >
                Felidézés fejből / Fő jegyzet
              </label>
              <textarea
                id="feynman-scratchpad"
                rows={5}
                value={lesson.feynmanNotes ?? ''}
                onChange={(e) =>
                  onUpdateLessonNotes(lesson.id, { feynmanNotes: e.target.value })
                }
                placeholder="Mire emlékszel fejből ebből az előadásból? Fogalmak, ábrák, életközeli példák…"
                className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1 border-t border-stone-100 pt-3">
            <label
              htmlFor="cornell-summary"
              className="block text-[11px] font-bold uppercase tracking-wider text-stone-500"
            >
              Összefoglalás (3–5 mondat saját szavakkal)
            </label>
            <textarea
              id="cornell-summary"
              rows={2}
              value={lesson.cornellSummary ?? ''}
              onChange={(e) =>
                onUpdateLessonNotes(lesson.id, { cornellSummary: e.target.value })
              }
              placeholder="Ha egy 12 évesnek kellene elmagyaráznod 3 mondatban, mi lenne a lényeg?"
              className="w-full resize-y rounded-xl border border-stone-200 bg-teal-50/30 px-3.5 py-2 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1 border-t border-stone-100 pt-3">
            <label
              htmlFor="lesson-progress-bookmark"
              className="block text-[11px] font-bold uppercase tracking-wider text-teal-700"
            >
              Hol tartasz a PDF-ben? (Könyvjelző a következő blokkhoz)
            </label>
            <input
              id="lesson-progress-bookmark"
              type="text"
              value={lesson.progressBookmark ?? ''}
              onChange={(e) =>
                onUpdateLessonNotes(lesson.id, { progressBookmark: e.target.value })
              }
              placeholder="pl. 2. blokk kész — következő: 3. blokk (13. oldal)"
              className="w-full rounded-xl border border-teal-200 bg-teal-50/30 px-3.5 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Quick Material Links */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="mb-3 text-xs font-bold tracking-wider text-stone-500 uppercase">
          Csatolt tananyagok gyors elérése
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {lessonMaterials.map((m) => {
            const Icon = MATERIAL_ICONS[m.type];
            const isUrl = /^https?:\/\//i.test(m.resourceLinkOrNote);
            return (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50/70 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0 text-stone-500" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-stone-800">
                      {MATERIAL_LABELS[m.type]}
                    </p>
                    <p className="truncate text-[11px] text-stone-500">
                      {m.resourceLinkOrNote ||
                        (m.status === 'READY' ? 'Kész' : 'Még nincs csatolva')}
                    </p>
                  </div>
                </div>
                {isUrl && (
                  <a
                    href={m.resourceLinkOrNote}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-lg p-1.5 text-teal-700 hover:bg-teal-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Completion Gate Modal (Active Recall Gate — Guardrail #3) */}
      {showGate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]">
          <div className="animate-fade-in w-full max-w-md rounded-2xl border border-stone-200 bg-white shadow-2xl">
            <div className="border-b border-stone-100 px-6 py-4">
              <div className="flex items-center gap-2 text-teal-700">
                <ShieldCheck className="h-5 w-5" />
                <span className="text-xs font-bold tracking-wider uppercase">
                  Kötelező Aktív Kimeneti Kapu
                </span>
              </div>
              <h2 className="mt-1 text-lg font-extrabold text-stone-900">
                Session lezárása és önértékelés
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                A lecke nem kaphat „Feldolgozott” státuszt puszta olvasás után. Adj meg egy kvíz
                eredményt <strong>vagy</strong> válassz Feynman-értékelést!
              </p>
            </div>

            <div className="space-y-5 px-6 py-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                  Kvíz / Tanulókártya eredmény (%) — opcionális
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="pl. 82"
                  value={recallScore}
                  onChange={(e) => setRecallScore(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 font-mono text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-stone-700">
                  Feynman-önértékelés (el tudod magyarázni fejből?)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        value: 'CLEAR' as FeynmanRating,
                        tone: 'border-emerald-300 bg-emerald-50 text-emerald-900',
                        hint: '+1/+3/+7 nap',
                      },
                      {
                        value: 'PARTIAL' as FeynmanRating,
                        tone: 'border-amber-300 bg-amber-50 text-amber-900',
                        hint: '+1 nap',
                      },
                      {
                        value: 'CONFUSED' as FeynmanRating,
                        tone: 'border-rose-300 bg-rose-50 text-rose-900',
                        hint: 'Ismétlendő',
                      },
                    ] as const
                  ).map(({ value, tone, hint }) => {
                    const active = feynman === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setFeynman(value)}
                        className={`rounded-xl border p-2.5 text-center transition cursor-pointer ${
                          active
                            ? `${tone} ring-1 ring-current`
                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        <p className="text-xs font-bold">{FEYNMAN_LABELS[value]}</p>
                        <p className="mt-0.5 text-[10px] opacity-75">{hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-stone-100 px-6 py-4">
              <button
                onClick={() => setShowGate(false)}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                Mégse
              </button>
              <button
                id="btn-confirm-recall-gate"
                disabled={!canConfirmGate}
                onClick={() => {
                  onCompleteWithGate(activeSession.id, {
                    recallScore: parsedScore,
                    feynmanRating: feynman,
                  });
                  setShowGate(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-teal-800 disabled:opacity-40 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Lezárás és következő kör ütemezése
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
