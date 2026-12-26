import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AppState, FeynmanRating, Lesson } from '../types/models';
import { FEYNMAN_LABELS, WEIGHT_LABELS } from '../lib/constants';
import { playCompleteChime, unlockAudio } from '../lib/audioChime';

interface ExamSimulatorModalProps {
  state: AppState;
  onClose: () => void;
  onRateLesson: (lessonId: string, rating: FeynmanRating) => void;
}

export function ExamSimulatorModal({
  state,
  onClose,
  onRateLesson,
}: ExamSimulatorModalProps) {
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [onlyCore, setOnlyCore] = useState<boolean>(true);
  const [durationMinutes, setDurationMinutes] = useState<3 | 5>(3);
  const [drawnLesson, setDrawnLesson] = useState<Lesson | null>(null);
  const [ratedFeedback, setRatedFeedback] = useState<FeynmanRating | null>(null);

  const [secondsLeft, setSecondsLeft] = useState(durationMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const targetEndTimeRef = useRef<number | null>(null);

  const subjectMap = useMemo(
    () => new Map(state.subjects.map((s) => [s.id, s])),
    [state.subjects],
  );

  const pool = useMemo(() => {
    return state.lessons.filter((l) => {
      if (subjectFilter !== 'ALL' && l.subjectId !== subjectFilter) return false;
      if (onlyCore && l.weight !== 'HIGH_CORE') return false;
      return true;
    });
  }, [state.lessons, subjectFilter, onlyCore]);

  useEffect(() => {
    if (!isRunning || targetEndTimeRef.current === null) return;
    const tick = () => {
      const target = targetEndTimeRef.current;
      if (target === null) return;
      const remaining = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        targetEndTimeRef.current = null;
        setIsRunning(false);
        playCompleteChime();
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const stopAndResetTimer = (minutes = durationMinutes) => {
    targetEndTimeRef.current = null;
    setIsRunning(false);
    setSecondsLeft(minutes * 60);
  };

  const drawRandomLesson = () => {
    if (pool.length === 0) return;
    const candidates =
      pool.length > 1 && drawnLesson
        ? pool.filter((l) => l.id !== drawnLesson.id)
        : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setDrawnLesson(chosen);
    setRatedFeedback(null);
    stopAndResetTimer(durationMinutes);
  };

  const toggleTimer = () => {
    if (!drawnLesson) return;
    if (isRunning) {
      if (targetEndTimeRef.current !== null) {
        setSecondsLeft(
          Math.max(0, Math.ceil((targetEndTimeRef.current - Date.now()) / 1000)),
        );
        targetEndTimeRef.current = null;
      }
      setIsRunning(false);
      return;
    }
    unlockAudio();
    const base = secondsLeft > 0 ? secondsLeft : durationMinutes * 60;
    if (secondsLeft <= 0) setSecondsLeft(base);
    targetEndTimeRef.current = Date.now() + base * 1000;
    setIsRunning(true);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const drawnSubject = drawnLesson ? subjectMap.get(drawnLesson.subjectId) : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]">
      <div className="animate-fade-in w-full max-w-lg rounded-2xl border border-stone-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Dices className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-stone-900">
                Tételhúzó (Vizsgaszimuláció)
              </h2>
              <p className="text-xs text-stone-500">
                Húzz egy véletlenszerű tételt, és mondd fel fejből időre.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
            aria-label="Bezárás"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filters */}
        <div className="grid gap-3 border-b border-stone-100 bg-stone-50/60 px-6 py-3.5 sm:grid-cols-3">
          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setDrawnLesson(null);
              stopAndResetTimer(durationMinutes);
            }}
            className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 sm:col-span-2"
          >
            <option value="ALL">Minden tantárgy ({state.lessons.length})</option>
            {state.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setOnlyCore((v) => !v);
              setDrawnLesson(null);
              stopAndResetTimer(durationMinutes);
            }}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              onlyCore
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-stone-200 bg-white text-stone-600'
            }`}
          >
            {onlyCore ? 'Csak HIGH_CORE' : 'Minden súly'}
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 px-6 py-6">
          {!drawnLesson ? (
            <div className="py-6 text-center">
              <p className="text-sm text-stone-600">
                Elérhető tételek a kalapban:{' '}
                <strong className="font-mono text-stone-900">{pool.length}</strong>
              </p>

              <div className="mt-4 inline-flex rounded-full border border-stone-200 bg-stone-50 p-1">
                {([3, 5] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setDurationMinutes(m);
                      setSecondsLeft(m * 60);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      durationMinutes === m
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-500'
                    }`}
                  >
                    {m} perc
                  </button>
                ))}
              </div>

              <div className="mt-6">
                <button
                  id="btn-draw-exam-topic"
                  type="button"
                  disabled={pool.length === 0}
                  onClick={drawRandomLesson}
                  className="inline-flex items-center gap-2 rounded-2xl bg-teal-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:bg-stone-200 disabled:text-stone-500 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Dices className="h-4 w-4" />
                  Tétel húzása
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Drawn Card */}
              <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-5 text-center">
                <p
                  className="text-xs font-bold tracking-wider uppercase"
                  style={{ color: drawnSubject?.color ?? '#0F766E' }}
                >
                  {drawnSubject?.name} • {WEIGHT_LABELS[drawnLesson.weight]}
                </p>
                <h3 className="mt-1.5 text-lg font-extrabold text-stone-900">
                  {drawnLesson.title}
                </h3>

                <div className="my-5 font-mono text-5xl font-bold tracking-tight text-stone-900 tabular-nums">
                  {mins}:{secs}
                </div>

                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={toggleTimer}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 cursor-pointer"
                  >
                    {isRunning ? (
                      <>
                        <Pause className="h-3.5 w-3.5 fill-current" /> Szünet
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" /> Időzítő indítása
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      targetEndTimeRef.current = null;
                      setIsRunning(false);
                      setSecondsLeft(durationMinutes * 60);
                    }}
                    className="rounded-xl border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-50 cursor-pointer"
                    title="Visszaállítás"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={drawRandomLesson}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                  >
                    <Dices className="h-3.5 w-3.5" /> Másik tétel
                  </button>
                </div>
              </div>

              {/* Feynman Self-Rating */}
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
                  Hogy sikerült fejből felmondani? (frissíti az ismétlési ütemtervet)
                </p>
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
                    const active = ratedFeedback === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => {
                          setRatedFeedback(value);
                          onRateLesson(drawnLesson.id, value);
                        }}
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
                {ratedFeedback && (
                  <p className="text-center text-xs font-semibold text-emerald-700">
                    Rögzítve: „{FEYNMAN_LABELS[ratedFeedback]}” — húzhatod a következő tételt!
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
