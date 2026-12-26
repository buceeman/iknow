import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Clock,
  Dices,
  FilePlus2,
  Headphones,
  Moon,
  Play,
  RefreshCw,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import type {
  AppState,
  ReplanReport,
  SessionType,
  StudySession,
} from '../types/models';
import { SESSION_TYPE_LABELS, WEIGHT_SHORT } from '../lib/constants';
import {
  diffDays,
  formatHungarianDate,
  formatShortDate,
} from '../lib/dateUtils';
import {
  computePrepStudyBalance,
  computeSubjectReadiness,
  getCompletedDeepStudyCount,
} from '../lib/scheduler';
import { CapacityChart } from './CapacityChart';

interface TodayDashboardProps {
  state: AppState;
  todayIso: string;
  pastCutoff: boolean;
  lastReport: ReplanReport | null;
  onDismissReport: () => void;
  onReplan: () => void;
  onStartSession: (session: StudySession) => void;
  onStartLessonFocus: (lessonId: string) => void;
  onSkipSession: (sessionId: string) => void;
  onCompleteLightSession: (sessionId: string) => void;
  onOpenWizard: () => void;
  onOpenExamSimulator: () => void;
}

const SESSION_META: Record<
  SessionType,
  { icon: typeof Brain; tone: string; badge: string }
> = {
  AUDIO_PRIME: {
    icon: Headphones,
    tone: 'text-sky-700',
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  DEEP_STUDY: {
    icon: Brain,
    tone: 'text-teal-700',
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  SPACED_REVIEW: {
    icon: RotateCcw,
    tone: 'text-emerald-700',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  PREP: {
    icon: FilePlus2,
    tone: 'text-amber-700',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

export function TodayDashboard({
  state,
  todayIso: today,
  pastCutoff,
  lastReport,
  onDismissReport,
  onReplan,
  onStartSession,
  onStartLessonFocus,
  onSkipSession,
  onCompleteLightSession,
  onOpenWizard,
  onOpenExamSimulator,
}: TodayDashboardProps) {
  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));
  const lessonMap = new Map(state.lessons.map((l) => [l.id, l]));

  const overdueLessons = state.lessons
    .filter((l) => l.nextReviewDate !== null && l.nextReviewDate < today)
    .sort((a, b) => (a.nextReviewDate ?? '').localeCompare(b.nextReviewDate ?? ''));

  const weakLessons = state.lessons
    .filter((l) => {
      if (l.status === 'NEEDS_REVIEW') return true;
      const last = l.reviewHistory?.[l.reviewHistory.length - 1];
      return Boolean(
        last && (last.feynmanRating === 'CONFUSED' || (last.recallScore !== null && last.recallScore < 60)),
      );
    })
    .slice(0, 4);

  const todaySessions = state.sessions
    .filter((s) => s.date === today)
    .sort((a, b) => a.orderInDay - b.orderInDay);

  const upcomingSessions = state.sessions
    .filter((s) => s.date > today && s.status === 'PLANNED')
    .sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : a.orderInDay - b.orderInDay))
    .slice(0, 6);

  const completedToday = todaySessions.filter((s) => s.status === 'COMPLETED').length;
  const skippedToday = todaySessions.filter((s) => s.status === 'SKIPPED').length;
  const balance = computePrepStudyBalance(state.sessions, today);

  const sortedSubjects = [...state.subjects].sort((a, b) =>
    a.examDate.localeCompare(b.examDate),
  );

  const groupOrder: SessionType[] = ['AUDIO_PRIME', 'DEEP_STUDY', 'SPACED_REVIEW', 'PREP'];
  const groupedToday = groupOrder
    .map((type) => ({
      type,
      items: todaySessions.filter((s) => s.sessionType === type),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Action Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
            {formatHungarianDate(today)}
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-stone-900">
            Napi Irányítópult
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            OxIPO ütemterv • Ma {completedToday}/{todaySessions.length} blokk kész
            {skippedToday > 0 ? ` (${skippedToday} kimaradt)` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="btn-exam-simulator"
            onClick={onOpenExamSimulator}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2 text-sm font-semibold text-amber-900 transition hover:bg-amber-100 cursor-pointer"
          >
            <Dices className="h-4 w-4 text-amber-700" />
            <span>Tételhúzó</span>
          </button>

          <button
            id="btn-add-lesson-dash"
            onClick={onOpenWizard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 hover:border-stone-300 cursor-pointer"
          >
            <FilePlus2 className="h-4 w-4 text-teal-700" />
            <span>Új lecke</span>
          </button>

          <button
            id="btn-dynamic-replan"
            onClick={onReplan}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Újratervezés (Dynamic Replan)</span>
          </button>
        </div>
      </div>

      {/* Sleep cutoff notice */}
      {pastCutoff && (
        <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-900 px-4 py-3 text-sm text-stone-100">
          <Moon className="h-4 w-4 shrink-0 text-amber-300" />
          <p>
            <strong>Alvásvédelem aktív ({state.scheduleProfile.sleepCutoffTime} után):</strong>{' '}
            Az ütemező az új fókuszblokkokat holnapra tolja a memória-konszolidáció érdekében.
          </p>
        </div>
      )}

      {/* Replan report banner */}
      {lastReport && (
        <div
          className={`flex items-start justify-between gap-4 rounded-xl border px-4 py-3 text-sm ${
            lastReport.overloadCount > 0
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-emerald-200 bg-emerald-50 text-emerald-950'
          }`}
        >
          <div className="space-y-1">
            <p className="font-semibold">
              Ütemterv frissítve — {lastReport.totalPlanned} blokk elosztva a vizsgákig.
            </p>
            {lastReport.warnings.map((w, i) => (
              <p key={i} className="text-xs opacity-90">
                • {w}
              </p>
            ))}
          </div>
          <button
            onClick={onDismissReport}
            className="shrink-0 text-xs font-semibold underline opacity-75 hover:opacity-100 cursor-pointer"
          >
            Bezár
          </button>
        </div>
      )}

      {/* Exam Countdowns & Prep vs Study Balance */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Subjects countdown (spans 2 cols) */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-2">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="text-sm font-bold text-stone-900">Közelgő vizsgák és készültség</h2>
            <span className="text-xs text-stone-500">Pareto-súlyozott %</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {sortedSubjects.map((subject) => {
              const daysLeft = diffDays(today, subject.examDate);
              const readiness = computeSubjectReadiness(state.lessons, subject.id);
              const isUrgent = daysLeft <= 7 && daysLeft >= 0;

              return (
                <div
                  key={subject.id}
                  className="rounded-xl border border-stone-100 bg-stone-50/60 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: subject.color }}
                      />
                      <span className="truncate text-xs font-bold text-stone-800">
                        {subject.name}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between">
                    <span
                      className={`font-mono text-lg font-bold tabular-nums ${
                        isUrgent ? 'text-rose-700' : 'text-stone-900'
                      }`}
                    >
                      {daysLeft > 0 ? `${daysLeft} nap` : daysLeft === 0 ? 'Ma!' : 'Elmúlt'}
                    </span>
                    <span className="font-mono text-xs font-semibold text-stone-600 tabular-nums">
                      {readiness}%
                    </span>
                  </div>

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${readiness}%`, backgroundColor: subject.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Prep vs Study Ratio (Guardrail #2) */}
        <div
          className={`rounded-2xl border p-5 ${
            balance.isWarning
              ? 'border-amber-300 bg-amber-50/50'
              : 'border-stone-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-stone-900">Előkészítés vs. Tanulás</h2>
            <span className="text-[11px] font-semibold text-stone-500">Cél: ≤20% Prep</span>
          </div>

          <div className="mt-4 flex items-baseline justify-between">
            <div>
              <p className="font-mono text-2xl font-bold text-stone-900 tabular-nums">
                {balance.studyRatio}%
              </p>
              <p className="text-xs text-stone-500">aktív tanulás / ismétlés</p>
            </div>
            <div className="text-right">
              <p
                className={`font-mono text-lg font-bold tabular-nums ${
                  balance.isWarning ? 'text-amber-700' : 'text-stone-700'
                }`}
              >
                {balance.prepRatio}%
              </p>
              <p className="text-xs text-stone-500">előkészítés (PREP)</p>
            </div>
          </div>

          <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{ width: `${balance.studyRatio}%` }}
            />
            <div
              className={`h-full transition-all duration-300 ${
                balance.isWarning ? 'bg-amber-500' : 'bg-stone-300'
              }`}
              style={{ width: `${balance.prepRatio}%` }}
            />
          </div>

          {balance.isWarning ? (
            <p className="mt-3 flex items-start gap-1.5 text-xs font-medium text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Az előkészítés aránya meghaladta a 20%-ot! Válts át aktív felidézésre.
              </span>
            </p>
          ) : (
            <p className="mt-3 text-xs text-stone-500">
              14 napos arány rendben ({balance.prepCount} prep / {balance.studyCount} tanulási blokk).
            </p>
          )}
        </div>
      </div>

      {/* 14-day Load vs. Capacity Strip */}
      <CapacityChart state={state} todayIso={today} />

      {/* Main content grid: Today's blocks + Upcoming peek */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900">Mai tanulási blokkok</h2>
            <span className="inline-flex items-center gap-1 text-xs text-stone-500">
              <Clock className="h-3.5 w-3.5" />
              Alvásvédelem: {state.scheduleProfile.sleepCutoffTime}
            </span>
          </div>

          {todaySessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
              <p className="text-sm font-semibold text-stone-700">
                Mára nincs betervezett blokk.
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Kattints az „Újratervezés (Dynamic Replan)” gombra az automatikus elosztáshoz.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedToday.map(({ type, items }) => {
                const meta = SESSION_META[type];
                const Icon = meta.icon;
                return (
                  <div key={type} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 ${meta.tone}`} />
                      <h3 className="text-xs font-bold tracking-wider text-stone-600 uppercase">
                        {SESSION_TYPE_LABELS[type]}
                      </h3>
                    </div>

                    <div className="space-y-2">
                      {items.map((session) => {
                        const lesson = lessonMap.get(session.lessonId);
                        const subject = lesson ? subjectMap.get(lesson.subjectId) : undefined;
                        if (!lesson || !subject) return null;

                        const isDone = session.status === 'COMPLETED';
                        const isSkipped = session.status === 'SKIPPED';

                        return (
                          <div
                            key={session.id}
                            className={`flex flex-col gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                              isDone
                                ? 'border-emerald-200 bg-emerald-50/30 opacity-80'
                                : isSkipped
                                  ? 'border-stone-200 bg-stone-50 opacity-60'
                                  : 'border-stone-200 bg-white hover:border-stone-300'
                            }`}
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold"
                                  style={{ color: subject.color }}
                                >
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: subject.color }}
                                  />
                                  {subject.name}
                                </span>
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badge}`}
                                >
                                  {WEIGHT_SHORT[lesson.weight]}
                                </span>
                                {session.sessionType === 'DEEP_STUDY' &&
                                  lesson.estimatedBlocks > 1 && (
                                    <span className="rounded-md border border-stone-200 bg-stone-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700 tabular-nums">
                                      {Math.min(
                                        lesson.estimatedBlocks,
                                        getCompletedDeepStudyCount(state.sessions, lesson.id) +
                                          (isDone ? 0 : 1),
                                      )}
                                      /{lesson.estimatedBlocks} blokk
                                    </span>
                                  )}
                                {isDone && session.recallScore !== null && (
                                  <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                                    Kvíz: {session.recallScore}%
                                  </span>
                                )}
                              </div>
                              <p
                                className={`truncate text-sm font-bold ${
                                  isSkipped
                                    ? 'line-through text-stone-500'
                                    : 'text-stone-900'
                                }`}
                              >
                                {lesson.title}
                              </p>
                              {lesson.progressBookmark?.trim() && !isDone && (
                                <p className="truncate text-[11px] font-medium text-teal-700">
                                  Könyvjelző: {lesson.progressBookmark}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {isDone ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Kész
                                </span>
                              ) : isSkipped ? (
                                <span className="rounded-lg bg-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-600">
                                  Kimaradt
                                </span>
                              ) : (
                                <>
                                  {session.sessionType === 'AUDIO_PRIME' ||
                                  session.sessionType === 'PREP' ? (
                                    <button
                                      onClick={() => onCompleteLightSession(session.id)}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 cursor-pointer"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                      Kész
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => onStartSession(session)}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 cursor-pointer"
                                    >
                                      <Play className="h-3.5 w-3.5 fill-current" />
                                      Fókusz
                                    </button>
                                  )}

                                  <button
                                    onClick={() => onSkipSession(session.id)}
                                    className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
                                    title="Kihagyás (majd Újratervezés)"
                                  >
                                    <SkipForward className="h-4 w-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Rail: Overdue, Weak Lessons & Upcoming */}
        <div className="space-y-4">
          {overdueLessons.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-rose-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider">
                  Lejárt ismétlések ({overdueLessons.length})
                </h2>
              </div>
              <ul className="space-y-2">
                {overdueLessons.slice(0, 4).map((l) => (
                  <li
                    key={l.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-rose-200/70 bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-stone-900">{l.title}</p>
                      <p className="font-mono text-[10px] text-rose-700">
                        Esedékes volt: {formatShortDate(l.nextReviewDate!)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartLessonFocus(l.id)}
                      className="shrink-0 rounded-lg bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800 cursor-pointer"
                    >
                      Ismétlés
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {weakLessons.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
              <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-amber-800">
                Leggyengébb leckék ({weakLessons.length})
              </h2>
              <ul className="space-y-2">
                {weakLessons.map((l) => {
                  const last = l.reviewHistory?.[l.reviewHistory.length - 1];
                  return (
                    <li
                      key={l.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-white px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-stone-900">{l.title}</p>
                        <p className="text-[10px] text-amber-800">
                          {last?.recallScore !== null && last?.recallScore !== undefined
                            ? `Utolsó kvíz: ${last.recallScore}%`
                            : 'Ismétlendő (Zavaros)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartLessonFocus(l.id)}
                        className="shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                      >
                        Gyakorlás
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-base font-bold text-stone-900">Következő napok</h2>
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
            {upcomingSessions.length === 0 ? (
              <p className="py-4 text-center text-xs text-stone-500">
                Nincs további betervezett blokk.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {upcomingSessions.map((s) => {
                  const lesson = lessonMap.get(s.lessonId);
                  const subject = lesson ? subjectMap.get(lesson.subjectId) : undefined;
                  if (!lesson || !subject) return null;
                  return (
                    <li key={s.id} className="flex items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-stone-500">
                          {formatHungarianDate(s.date)}
                        </p>
                        <p className="truncate text-xs font-bold text-stone-800">
                          {lesson.title}
                        </p>
                        <span
                          className="text-[11px] font-medium"
                          style={{ color: subject.color }}
                        >
                          {subject.name}
                        </span>
                      </div>
                      <span className="shrink-0 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                        {SESSION_TYPE_LABELS[s.sessionType].split(' ')[0]}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            </div>
          </div>
        </div>
      </div>

      {/* Daily Evening Reflection & Self-Reward Card (2. PPT, slides 11 & 14; 3. PPT, slides 9–11) */}
      <section
        className={`rounded-2xl border p-5 ${
          pastCutoff || (todaySessions.length > 0 && completedToday === todaySessions.length)
            ? 'border-emerald-200 bg-emerald-50/40'
            : 'border-stone-200 bg-white'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-extrabold uppercase tracking-wider text-teal-800">
              {pastCutoff
                ? 'Esti zárás és visszatekintés'
                : 'Napi értékelés és önjutalmazás'}
            </p>
            <h2 className="text-base font-bold text-stone-900">
              {completedToday === 0
                ? 'Még egy kis lépés is számít ma — kezdd a legnehezebbel!'
                : completedToday === todaySessions.length && todaySessions.length > 0
                  ? 'Szuper nap! Minden mai blokk pipa — ideje a megérdemelt pihenésnek és önjutalmazásnak.'
                  : `Ma már ${completedToday} blokkot elvégeztél — jó úton haladsz!`}
            </h2>
            <p className="text-xs text-stone-600">
              {skippedToday > 0
                ? `${skippedToday} kimaradt blokk átcsúszik — a pozitív hozzáállás lényege az újratervezés, nem a bűntudat.`
                : 'Este nézd át röviden a holnapi napot, és adj magadnak egy apró jutalmat a mai fókuszért (séta, kedvenc tea, szabadidő).'}
            </p>
          </div>

          {skippedToday > 0 && (
            <button
              type="button"
              onClick={onReplan}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Átcsúszók újratervezése
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
