import type { AppState } from '../types/models';
import { DAY_SHORT_LABELS } from '../lib/constants';
import { addDays, formatShortDate, getDayOfWeek, toISODate } from '../lib/dateUtils';
import { getDayCapacity } from '../lib/scheduler';

interface CapacityChartProps {
  state: AppState;
  todayIso?: string;
}

export function CapacityChart({ state, todayIso }: CapacityChartProps) {
  const today = todayIso ?? toISODate(new Date());

  const days = Array.from({ length: 14 }, (_, idx) => {
    const date = addDays(today, idx);
    const dow = getDayOfWeek(date);
    const cap = getDayCapacity(state.scheduleProfile, date);
    const daySessions = state.sessions.filter(
      (s) => s.date === date && s.status !== 'SKIPPED',
    );
    const completed = daySessions.filter((s) => s.status === 'COMPLETED').length;
    const planned = daySessions.length;
    const exams = state.subjects.filter((s) => s.examDate === date);
    const overloaded = planned > cap.maxSessions;

    return {
      date,
      isToday: idx === 0,
      dayShort: DAY_SHORT_LABELS[dow],
      shortDate: formatShortDate(date),
      maxSessions: cap.maxSessions,
      isBusyDay: cap.isBusyDay,
      completed,
      planned,
      overloaded,
      exams,
    };
  });

  const maxScale = Math.max(
    4,
    ...days.map((d) => Math.max(d.maxSessions, d.planned)),
  );
  const overloadedDays = days.filter((d) => d.overloaded).length;

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-stone-900">
            14 napos terhelés vs. kapacitás
          </h2>
          <p className="text-xs text-stone-500">
            {overloadedDays > 0
              ? `${overloadedDays} nap túlterhelt — érdemes újratervezni vagy rövidíteni a kiegészítő anyagokat.`
              : 'Minden nap a beállított kapacitáson belül van.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-stone-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" /> Tervezett
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Kész
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Túlterhelt
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> Vizsganap
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[560px] grid-cols-14 gap-1.5">
          {days.map((d) => {
            const capHeightPct = Math.round((d.maxSessions / maxScale) * 100);
            const plannedHeightPct = Math.round((d.planned / maxScale) * 100);
            const completedHeightPct = Math.round((d.completed / maxScale) * 100);

            const examTooltip =
              d.exams.length > 0
                ? ` | Vizsga: ${d.exams.map((e) => e.name).join(', ')}`
                : '';

            return (
              <div
                key={d.date}
                title={`${d.shortDate} (${d.dayShort}): ${d.planned}/${d.maxSessions} blokk (${d.completed} kész)${d.isBusyDay ? ' • Zsúfolt nap' : ''}${examTooltip}`}
                className={`flex flex-col items-center rounded-xl p-1.5 transition ${
                  d.isToday
                    ? 'bg-teal-50/70 ring-1 ring-teal-200'
                    : d.exams.length > 0
                      ? 'bg-amber-50/70 ring-1 ring-amber-200'
                      : 'hover:bg-stone-50'
                }`}
              >
                {/* Exam marker */}
                <div className="mb-1 flex h-2.5 items-center justify-center gap-0.5">
                  {d.exams.map((exam) => (
                    <span
                      key={exam.id}
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: exam.color }}
                    />
                  ))}
                </div>

                {/* Bar container */}
                <div className="relative flex h-24 w-full max-w-[28px] items-end justify-center overflow-hidden rounded-md bg-stone-100">
                  {/* Capacity ceiling dashed line */}
                  <div
                    className="pointer-events-none absolute inset-x-0 border-t border-dashed border-stone-400/80"
                    style={{ bottom: `${capHeightPct}%` }}
                  />

                  {/* Planned bar */}
                  {d.planned > 0 && (
                    <div
                      className={`w-full rounded-t-sm transition-all duration-300 ${
                        d.overloaded ? 'bg-rose-500' : 'bg-teal-600'
                      }`}
                      style={{ height: `${plannedHeightPct}%` }}
                    />
                  )}

                  {/* Completed overlay bar */}
                  {d.completed > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 rounded-t-sm bg-emerald-500 transition-all duration-300"
                      style={{ height: `${completedHeightPct}%` }}
                    />
                  )}
                </div>

                {/* Count ratio */}
                <span
                  className={`mt-1.5 font-mono text-[10px] font-bold tabular-nums ${
                    d.overloaded ? 'text-rose-700' : 'text-stone-700'
                  }`}
                >
                  {d.planned}/{d.maxSessions}
                </span>

                {/* Day label */}
                <span
                  className={`text-[10px] font-semibold ${
                    d.isToday ? 'text-teal-800' : 'text-stone-500'
                  }`}
                >
                  {d.dayShort}
                </span>
                <span className="font-mono text-[9px] text-stone-400 tabular-nums">
                  {d.date.slice(8)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
