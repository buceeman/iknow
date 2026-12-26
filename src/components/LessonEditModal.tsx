import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import type { Lesson, LessonStatus, LessonWeight, Subject } from '../types/models';
import { LESSON_STATUS_LABELS, WEIGHT_LABELS } from '../lib/constants';

interface LessonEditModalProps {
  lesson: Lesson;
  subjects: Subject[];
  onClose: () => void;
  onSave: (updated: Lesson, syncMaterialWeights: boolean) => void;
}

const LESSON_STATUSES: LessonStatus[] = [
  'NOT_STARTED',
  'PREPARED',
  'PROCESSED',
  'NEEDS_REVIEW',
  'MASTERED',
];

const LESSON_WEIGHTS: LessonWeight[] = [
  'HIGH_CORE',
  'MEDIUM',
  'LOW_SUPPLEMENT',
];

export function LessonEditModal({
  lesson,
  subjects,
  onClose,
  onSave,
}: LessonEditModalProps) {
  const [title, setTitle] = useState(lesson.title);
  const [subjectId, setSubjectId] = useState(lesson.subjectId);
  const [weight, setWeight] = useState<LessonWeight>(lesson.weight);
  const [estimatedBlocks, setEstimatedBlocks] = useState(lesson.estimatedBlocks);
  const [status, setStatus] = useState<LessonStatus>(lesson.status);
  const [nextReviewDate, setNextReviewDate] = useState(lesson.nextReviewDate ?? '');
  const [syncMaterialWeights, setSyncMaterialWeights] = useState(true);

  const weightChanged = weight !== lesson.weight;

  const handleSave = () => {
    if (!title.trim() || !subjectId) return;
    onSave(
      {
        ...lesson,
        title: title.trim(),
        subjectId,
        weight,
        estimatedBlocks: Math.max(1, Math.min(8, estimatedBlocks || 1)),
        status,
        nextReviewDate: nextReviewDate.trim() ? nextReviewDate.trim() : null,
      },
      weightChanged && syncMaterialWeights,
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]">
      <div className="animate-fade-in w-full max-w-lg rounded-2xl border border-stone-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Pencil className="h-4 w-4 text-teal-700" />
            <h3 className="text-base font-extrabold text-stone-900">
              Lecke szerkesztése
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
            aria-label="Bezárás"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div>
            <label
              htmlFor="edit-lesson-title"
              className="mb-1 block text-xs font-semibold text-stone-700"
            >
              Lecke / Előadás címe
            </label>
            <input
              id="edit-lesson-title"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-lesson-subject"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Tantárgy
              </label>
              <select
                id="edit-lesson-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-lesson-blocks"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Becsült Pomodoro blokkok
              </label>
              <input
                id="edit-lesson-blocks"
                type="number"
                min={1}
                max={8}
                value={estimatedBlocks}
                onChange={(e) =>
                  setEstimatedBlocks(Math.max(1, Math.min(8, Number(e.target.value) || 1)))
                }
                className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 font-mono text-sm tabular-nums text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Pareto súlyozás
            </label>
            <div className="grid grid-cols-3 gap-2">
              {LESSON_WEIGHTS.map((w) => {
                const active = weight === w;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWeight(w)}
                    className={`rounded-xl border px-2 py-2 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'border-teal-700 bg-teal-50 text-teal-900'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {WEIGHT_LABELS[w]}
                  </button>
                );
              })}
            </div>
            {weightChanged && (
              <label className="mt-2 flex items-center gap-2 text-[11px] font-medium text-stone-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncMaterialWeights}
                  onChange={(e) => setSyncMaterialWeights(e.target.checked)}
                  className="accent-teal-700"
                />
                <span>
                  Az új súlyhoz igazítom a még nem „Kész” anyagformátumokat is
                </span>
              </label>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-lesson-status"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Tudásszint / státusz
              </label>
              <select
                id="edit-lesson-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as LessonStatus)}
                className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              >
                {LESSON_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {LESSON_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="edit-lesson-review-date"
                  className="text-xs font-semibold text-stone-700"
                >
                  Következő ismétlés
                </label>
                {nextReviewDate && (
                  <button
                    type="button"
                    onClick={() => setNextReviewDate('')}
                    className="text-[10px] font-semibold text-stone-500 hover:text-stone-800 cursor-pointer"
                  >
                    Töröl
                  </button>
                )}
              </div>
              <input
                id="edit-lesson-review-date"
                type="date"
                value={nextReviewDate}
                onChange={(e) => setNextReviewDate(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 font-mono text-xs text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-stone-100 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
          >
            Mégse
          </button>
          <button
            id="btn-save-lesson-edit"
            type="button"
            disabled={!title.trim() || !subjectId}
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:bg-stone-200 disabled:text-stone-500 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" /> Mentés
          </button>
        </div>
      </div>
    </div>
  );
}
