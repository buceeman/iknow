import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckSquare,
  Copy,
  FileText,
  Headphones,
  Layers,
  Network,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type {
  Lesson,
  LessonWeight,
  MaterialAsset,
  MaterialType,
  QualityChecklist,
  Subject,
} from '../types/models';
import {
  MATERIAL_LABELS,
  MATERIAL_TYPES,
  WEIGHT_LABELS,
  getOptionalMaterialTypes,
  getRecommendedMaterialTypes,
} from '../lib/constants';
import { generateId } from '../lib/dateUtils';
import { buildExplanationPdfPrompt, copyTextToClipboard } from '../lib/promptGenerator';

interface GuidedLessonModalProps {
  subjects: Subject[];
  defaultSubjectId?: string;
  existingLessons: Lesson[];
  onClose: () => void;
  onCreate: (lesson: Lesson, materials: MaterialAsset[]) => void;
}

const MATERIAL_ICONS: Record<MaterialType, typeof FileText> = {
  EXPLANATION_PDF: FileText,
  FLASHCARDS_QUIZ: Layers,
  MINDMAP: Network,
  AUDIO_OVERVIEW: Headphones,
};

const CHECKLIST_ITEMS: Array<{ key: keyof QualityChecklist; label: string; hint: string }> = [
  { key: 'hasOutline', label: 'Tematika', hint: 'Áttekinthető vázlat és címsorok' },
  { key: 'hasBlockSummaries', label: 'Blokk-összefoglalók', hint: 'Rövid tézis minden szakasz végén' },
  { key: 'hasGlossary', label: 'Fogalomtár', hint: 'Kulcsfogalmak pontos definícióval' },
  { key: 'hasCheckQuestions', label: 'Ellenőrző kérdések', hint: 'Aktív felidézést tesztelő kérdések' },
];

export function GuidedLessonModal({
  subjects,
  defaultSubjectId,
  existingLessons,
  onClose,
  onCreate,
}: GuidedLessonModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [subjectId, setSubjectId] = useState(defaultSubjectId ?? subjects[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [estimatedBlocks, setEstimatedBlocks] = useState(2);
  const [weight, setWeight] = useState<LessonWeight>('HIGH_CORE');

  const [readyMap, setReadyMap] = useState<Record<MaterialType, boolean>>({
    EXPLANATION_PDF: false,
    FLASHCARDS_QUIZ: false,
    MINDMAP: false,
    AUDIO_OVERVIEW: false,
  });
  const [notesMap, setNotesMap] = useState<Record<MaterialType, string>>({
    EXPLANATION_PDF: '',
    FLASHCARDS_QUIZ: '',
    MINDMAP: '',
    AUDIO_OVERVIEW: '',
  });
  const [checklist, setChecklist] = useState<QualityChecklist>({
    hasOutline: false,
    hasBlockSummaries: false,
    hasGlossary: false,
    hasCheckQuestions: false,
  });
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const selectedSubject = subjects.find((s) => s.id === subjectId);

  const handleCopyPrompt = async () => {
    const prompt = buildExplanationPdfPrompt({
      subjectName: selectedSubject?.name ?? '',
      lessonTitle: title.trim() || 'Új előadás',
      weight,
    });
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2400);
    }
  };

  const recommended = getRecommendedMaterialTypes(weight);
  const optional = getOptionalMaterialTypes(weight);

  const handleWeightChange = (w: LessonWeight) => {
    setWeight(w);
    if (w === 'LOW_SUPPLEMENT') setEstimatedBlocks(1);
    else if (w === 'MEDIUM' && estimatedBlocks < 2) setEstimatedBlocks(2);
    else if (w === 'HIGH_CORE' && estimatedBlocks < 2) setEstimatedBlocks(2);
  };

  const handleSubmit = () => {
    if (!title.trim() || !subjectId) return;

    const lessonId = generateId('les');
    const orderIndex =
      existingLessons.filter((l) => l.subjectId === subjectId).length + 1;

    const pdfReady = readyMap.EXPLANATION_PDF;
    const quizReady = readyMap.FLASHCARDS_QUIZ;
    const isPrepared = pdfReady && quizReady;

    const lesson: Lesson = {
      id: lessonId,
      subjectId,
      orderIndex,
      title: title.trim(),
      weight,
      estimatedBlocks,
      status: isPrepared ? 'PREPARED' : 'NOT_STARTED',
      repetitionStage: 0,
      nextReviewDate: null,
    };

    const materials: MaterialAsset[] = MATERIAL_TYPES.map((type) => {
      const isRec = recommended.includes(type);
      const status = !isRec
        ? 'SKIPPED_BY_WEIGHT'
        : readyMap[type]
          ? 'READY'
          : 'MISSING';
      return {
        id: `mat-${lessonId}-${type}`,
        lessonId,
        type,
        status,
        resourceLinkOrNote: notesMap[type].trim(),
        ...(type === 'EXPLANATION_PDF' ? { qualityChecklist: checklist } : {}),
      };
    });

    onCreate(lesson, materials);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-[2px]">
      <div className="animate-fade-in w-full max-w-xl rounded-2xl border border-stone-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-teal-700 uppercase">
              Vezetett hozzáadás • {step}/3. lépés
            </p>
            <h2 className="text-lg font-bold text-stone-900">
              {step === 1 && 'Új lecke és Pareto súlyozás'}
              {step === 2 && 'Ajánlott tananyag-formátumok'}
              {step === 3 && 'Prompt-minőség ellenőrző (PDF)'}
            </h2>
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
        <div className="space-y-5 px-6 py-5">
          {step === 1 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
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
                    Becsült Pomodoro blokkok
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={estimatedBlocks}
                    onChange={(e) =>
                      setEstimatedBlocks(Math.max(1, Math.min(8, Number(e.target.value) || 1)))
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 tabular-nums focus:border-teal-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                  Előadás / PPT címe
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="pl. 5. előadás: Szociális segélyezés rendszere"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-stone-700">
                  Pareto súlyozás (80/20 elv)
                </label>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {(
                    [
                      {
                        w: 'HIGH_CORE' as LessonWeight,
                        desc: 'Mind a 4 formátum ajánlott. Vizsgán biztosan szerepel.',
                      },
                      {
                        w: 'MEDIUM' as LessonWeight,
                        desc: 'PDF + Kártya kötelező, Audió opcionális.',
                      },
                      {
                        w: 'LOW_SUPPLEMENT' as LessonWeight,
                        desc: 'Csak PDF + Kártya (időspórolás miatt a többi kihagyva).',
                      },
                    ] as const
                  ).map(({ w, desc }) => {
                    const active = weight === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => handleWeightChange(w)}
                        className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                          active
                            ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600'
                            : 'border-stone-200 bg-white hover:border-stone-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-bold ${
                              active ? 'text-teal-900' : 'text-stone-800'
                            }`}
                          >
                            {WEIGHT_LABELS[w]}
                          </span>
                          {active && <Check className="h-3.5 w-3.5 text-teal-700" />}
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-stone-500">
                          {desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="flex items-start gap-2 rounded-xl border border-teal-100 bg-teal-50/60 px-3.5 py-2.5 text-xs text-teal-900">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <p>
                  A(z) <strong>{WEIGHT_LABELS[weight]}</strong> besorolás alapján a rendszer
                  automatikusan kihagyta a felesleges formátumokat. Jelöld be, amelyik már kész van.
                </p>
              </div>

              {MATERIAL_TYPES.map((type) => {
                const Icon = MATERIAL_ICONS[type];
                const isRec = recommended.includes(type);
                const isOpt = optional.includes(type);
                const checked = readyMap[type];

                return (
                  <div
                    key={type}
                    className={`rounded-xl border p-3 transition ${
                      !isRec
                        ? 'border-stone-100 bg-stone-50 opacity-60'
                        : checked
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-stone-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        disabled={!isRec}
                        onClick={() =>
                          setReadyMap((prev) => ({ ...prev, [type]: !prev[type] }))
                        }
                        className="flex flex-1 items-center gap-3 text-left disabled:cursor-not-allowed cursor-pointer"
                      >
                        <div className="text-stone-500">
                          {!isRec ? (
                            <Square className="h-4 w-4 text-stone-300" />
                          ) : checked ? (
                            <CheckSquare className="h-4 w-4 text-emerald-700" />
                          ) : (
                            <Square className="h-4 w-4 text-stone-400" />
                          )}
                        </div>
                        <Icon className="h-4 w-4 text-stone-600" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-stone-900">
                              {MATERIAL_LABELS[type]}
                            </span>
                            {!isRec && (
                              <span className="rounded bg-stone-200 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                                Kihagyva (súly miatt)
                              </span>
                            )}
                            {isOpt && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                Opcionális
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    </div>

                    {isRec && (
                      <input
                        type="text"
                        placeholder="Fájlnév, NotebookLM link vagy rövid jegyzet (opcionális)"
                        value={notesMap[type]}
                        onChange={(e) =>
                          setNotesMap((prev) => ({ ...prev, [type]: e.target.value }))
                        }
                        className="mt-2.5 w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-800 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2.5 rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-teal-950">
                  <p className="font-bold">Még nincs kész a Magyarázó PDF?</p>
                  <p className="mt-0.5 text-teal-800/90">
                    Másold ki a súlyozásra szabott NotebookLM / Gemini promptot egy kattintással.
                  </p>
                </div>
                <button
                  id="btn-copy-ai-prompt-wizard"
                  type="button"
                  onClick={() => void handleCopyPrompt()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 cursor-pointer"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Kimásolva!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Prompt másolása
                    </>
                  )}
                </button>
              </div>

              <p className="text-sm text-stone-600">
                Mielőtt elkezded a fókusz tanulást, ellenőrizd, hogy a{' '}
                <strong>Magyarázó PDF</strong> tartalmazza-e a hatékony PQRST feldolgozáshoz
                szükséges négy elemet:
              </p>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {CHECKLIST_ITEMS.map(({ key, label, hint }) => {
                  const active = checklist[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setChecklist((prev) => ({ ...prev, [key]: !prev[key] }))
                      }
                      className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-left transition cursor-pointer ${
                        active
                          ? 'border-emerald-300 bg-emerald-50/60'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      {active ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{label}</p>
                        <p className="text-xs text-stone-500">{hint}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {readyMap.EXPLANATION_PDF && readyMap.FLASHCARDS_QUIZ ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs text-emerald-900">
                  A lecke azonnal <strong>Előkészítve</strong> státusszal jön létre, és mehet a
                  következő szabad fókuszblokkba.
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-900">
                  A lecke <strong>Nem indult</strong> státusszal jön létre; az ütemező egy rövid{' '}
                  <code>PREP</code> blokkot is betervez elé.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-stone-100 px-6 py-4">
          <button
            type="button"
            onClick={() => (step === 1 ? onClose() : setStep((step - 1) as 1 | 2))}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-stone-600 transition hover:bg-stone-100 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{step === 1 ? 'Mégse' : 'Vissza'}</span>
          </button>

          {step < 3 ? (
            <button
              type="button"
              disabled={step === 1 && (!title.trim() || !subjectId)}
              onClick={() => setStep((step + 1) as 2 | 3)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40 cursor-pointer"
            >
              <span>Tovább</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Lecke hozzáadása</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
