import { History, X } from 'lucide-react';
import type { Lesson } from '../types/models';
import { FEYNMAN_LABELS } from '../lib/constants';
import { formatShortDate } from '../lib/dateUtils';

interface LessonHistoryModalProps {
  lesson: Lesson;
  subjectName: string;
  onClose: () => void;
}

export function LessonHistoryModal({
  lesson,
  subjectName,
  onClose,
}: LessonHistoryModalProps) {
  const history = [...(lesson.reviewHistory ?? [])].reverse();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]">
      <div className="animate-fade-in w-full max-w-md rounded-2xl border border-stone-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-2 border-b border-stone-100 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-teal-700">
              <History className="h-4 w-4 shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Előzménynapló • {subjectName}
              </span>
            </div>
            <h3 className="mt-1 truncate text-base font-extrabold text-stone-900">
              {lesson.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] space-y-4 overflow-y-auto px-5 py-4">
          {/* Review History */}
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">
              Kvíz- és Feynman-értékelések ({history.length})
            </h4>
            {history.length === 0 ? (
              <p className="rounded-xl border border-dashed border-stone-200 px-3.5 py-4 text-center text-xs text-stone-500">
                Még nincs rögzített aktív felidézési eredmény ehhez a leckéhez.
              </p>
            ) : (
              <ul className="space-y-2">
                {history.map((entry, idx) => (
                  <li
                    key={`${entry.date}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-mono font-bold text-stone-800">
                        {formatShortDate(entry.date)}
                      </p>
                      <p className="text-[10px] text-stone-500">
                        {entry.source === 'EXAM_SIM' ? 'Tételhúzó szimuláció' : 'Fókusz blokk'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {entry.recallScore !== null && (
                        <span className="rounded bg-teal-50 px-2 py-0.5 font-mono text-[11px] font-bold text-teal-800">
                          {entry.recallScore}%
                        </span>
                      )}
                      {entry.feynmanRating && (
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            entry.feynmanRating === 'CLEAR'
                              ? 'bg-emerald-100 text-emerald-800'
                              : entry.feynmanRating === 'CONFUSED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {FEYNMAN_LABELS[entry.feynmanRating]}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Saved Cornell + Feynman Notes */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Mentett Cornell + Feynman-lap jegyzetek
            </h4>
            {lesson.cornellCues?.trim() ||
            lesson.feynmanNotes?.trim() ||
            lesson.cornellSummary?.trim() ? (
              <div className="space-y-2">
                {lesson.cornellCues?.trim() && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2.5">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      Kulcsszavak / Kérdések
                    </p>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-stone-700">
                      {lesson.cornellCues}
                    </p>
                  </div>
                )}
                {lesson.feynmanNotes?.trim() && (
                  <div className="rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                      Felidézés fejből / Fő jegyzet
                    </p>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-stone-700">
                      {lesson.feynmanNotes}
                    </p>
                  </div>
                )}
                {lesson.cornellSummary?.trim() && (
                  <div className="rounded-xl border border-teal-200 bg-teal-50/40 px-3.5 py-2.5">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-teal-800">
                      Összefoglalás
                    </p>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-stone-700">
                      {lesson.cornellSummary}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-stone-400">
                Még nincs mentett jegyzet a Fókusz Mód Cornell + Feynman-lapjáról.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
