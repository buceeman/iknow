import { useMemo, useState } from 'react';
import { Check, ListPlus, X } from 'lucide-react';
import type {
  Lesson,
  LessonWeight,
  MaterialAsset,
  Subject,
} from '../types/models';
import {
  MATERIAL_TYPES,
  WEIGHT_LABELS,
  getRecommendedMaterialTypes,
} from '../lib/constants';
import { generateId } from '../lib/dateUtils';

interface BulkImportModalProps {
  subjects: Subject[];
  defaultSubjectId?: string;
  existingLessons: Lesson[];
  onClose: () => void;
  onImport: (lessons: Lesson[], materials: MaterialAsset[]) => void;
}

function parseLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter((line) => line.length > 0);
}

export function BulkImportModal({
  subjects,
  defaultSubjectId,
  existingLessons,
  onClose,
  onImport,
}: BulkImportModalProps) {
  const [subjectId, setSubjectId] = useState(defaultSubjectId ?? subjects[0]?.id ?? '');
  const [weight, setWeight] = useState<LessonWeight>('MEDIUM');
  const [estimatedBlocks, setEstimatedBlocks] = useState(2);
  const [rawText, setRawText] = useState('');

  const parsedTitles = useMemo(() => parseLines(rawText), [rawText]);

  const handleWeightChange = (w: LessonWeight) => {
    setWeight(w);
    if (w === 'LOW_SUPPLEMENT') setEstimatedBlocks(1);
    else if (estimatedBlocks < 2) setEstimatedBlocks(2);
  };

  const handleImport = () => {
    if (!subjectId || parsedTitles.length === 0) return;

    const baseOrder = existingLessons.filter((l) => l.subjectId === subjectId).length;
    const recommended = getRecommendedMaterialTypes(weight);

    const lessons: Lesson[] = [];
    const materials: MaterialAsset[] = [];

    parsedTitles.forEach((title, idx) => {
      const lessonId = generateId('les');
      lessons.push({
        id: lessonId,
        subjectId,
        orderIndex: baseOrder + idx + 1,
        title,
        weight,
        estimatedBlocks,
        status: 'NOT_STARTED',
        repetitionStage: 0,
        nextReviewDate: null,
      });

      MATERIAL_TYPES.forEach((type) => {
        const isRec = recommended.includes(type);
        materials.push({
          id: `mat-${lessonId}-${type}`,
          lessonId,
          type,
          status: isRec ? 'MISSING' : 'SKIPPED_BY_WEIGHT',
          resourceLinkOrNote: '',
          ...(type === 'EXPLANATION_PDF'
            ? {
                qualityChecklist: {
                  hasOutline: false,
                  hasBlockSummaries: false,
                  hasGlossary: false,
                  hasCheckQuestions: false,
                },
              }
            : {}),
        });
      });
    });

    onImport(lessons, materials);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-[2px]">
      <div className="animate-fade-in w-full max-w-xl rounded-2xl border border-stone-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <ListPlus className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-stone-900">
                Tömeges lecke-import
              </h2>
              <p className="text-xs text-stone-500">
                Illessz be egy tematikát — soronként 1 előadás jön létre.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
            aria-label="Bezárás"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                Tantárgy
              </label>
              <select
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
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                Blokk / lecke
              </label>
              <input
                type="number"
                min={1}
                max={8}
                value={estimatedBlocks}
                onChange={(e) =>
                  setEstimatedBlocks(Math.max(1, Math.min(8, Number(e.target.value) || 1)))
                }
                className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 font-mono text-sm tabular-nums focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Alapértelmezett Pareto súlyozás
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['HIGH_CORE', 'MEDIUM', 'LOW_SUPPLEMENT'] as const).map((w) => {
                const active = weight === w;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => handleWeightChange(w)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition cursor-pointer ${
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
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-700">
                Előadások listája (soronként 1 cím)
              </label>
              <span className="font-mono text-[11px] font-semibold text-teal-700">
                {parsedTitles.length} felismerve
              </span>
            </div>
            <textarea
              rows={7}
              autoFocus
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`pl.\n1. előadás: A közigazgatás fogalma\n2. előadás: Szervezetrendszer és hatáskörök\n- 3. előadás: Hatósági eljárás (Ákr.)`}
              className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] text-stone-500">
              A sorszámozást vagy felsorolásjeleket (<code>-</code>, <code>*</code>, <code>•</code>) automatikusan letisztítjuk. A súlyozásnak megfelelő 4 alapformátum szintén létrejön.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-stone-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
          >
            Mégse
          </button>
          <button
            id="btn-confirm-bulk-import"
            type="button"
            disabled={!subjectId || parsedTitles.length === 0}
            onClick={handleImport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:bg-stone-200 disabled:text-stone-500 disabled:cursor-not-allowed cursor-pointer"
          >
            <Check className="h-4 w-4" />
            <span>
              {parsedTitles.length > 0
                ? `${parsedTitles.length} lecke importálása`
                : 'Importálás'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
