import { useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  FileText,
  Headphones,
  History,
  Layers,
  ListPlus,
  Minus,
  Network,
  Pencil,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppState,
  Lesson,
  LessonStatus,
  LessonWeight,
  MaterialAsset,
  MaterialStatus,
  MaterialType,
  QualityChecklist,
  Subject,
} from '../types/models';
import {
  LESSON_STATUS_LABELS,
  MATERIAL_LABELS,
  MATERIAL_SHORT_LABELS,
  MATERIAL_TYPES,
  SUBJECT_COLORS,
  WEIGHT_LABELS,
} from '../lib/constants';
import { addDays, formatShortDate, generateId } from '../lib/dateUtils';
import { computeSubjectReadiness, getCompletedDeepStudyCount } from '../lib/scheduler';
import { buildExplanationPdfPrompt, copyTextToClipboard } from '../lib/promptGenerator';
import { SubjectEditModal } from './SubjectEditModal';
import { LessonHistoryModal } from './LessonHistoryModal';
import { LessonEditModal } from './LessonEditModal';

interface CurriculumMatrixProps {
  state: AppState;
  todayIso: string;
  onOpenWizard: (subjectId?: string) => void;
  onOpenBulkImport: (subjectId?: string) => void;
  onAddSubject: (subject: Subject) => void;
  onUpdateSubject: (subject: Subject) => void;
  onRequestDeleteSubject: (subject: Subject) => void;
  onUpdateLesson: (updated: Lesson, syncMaterialWeights: boolean) => void;
  onDeleteLesson: (lessonId: string) => void;
  onUpdateMaterial: (material: MaterialAsset) => void;
  onStartLessonFocus: (lessonId: string) => void;
}

const MATERIAL_ICONS: Record<MaterialType, typeof FileText> = {
  EXPLANATION_PDF: FileText,
  FLASHCARDS_QUIZ: Layers,
  MINDMAP: Network,
  AUDIO_OVERVIEW: Headphones,
};

const STATUS_BADGE: Record<LessonStatus, string> = {
  NOT_STARTED: 'bg-stone-100 text-stone-600',
  PREPARED: 'bg-sky-50 text-sky-700 border border-sky-200',
  PROCESSED: 'bg-teal-50 text-teal-800 border border-teal-200',
  NEEDS_REVIEW: 'bg-rose-50 text-rose-700 border border-rose-200',
  MASTERED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
};

const WEIGHT_BADGE: Record<LessonWeight, string> = {
  HIGH_CORE: 'bg-amber-50 text-amber-800 border border-amber-200',
  MEDIUM: 'bg-stone-100 text-stone-700',
  LOW_SUPPLEMENT: 'bg-stone-50 text-stone-500 border border-stone-200',
};

export function CurriculumMatrix({
  state,
  todayIso,
  onOpenWizard,
  onOpenBulkImport,
  onAddSubject,
  onUpdateSubject,
  onRequestDeleteSubject,
  onUpdateLesson,
  onDeleteLesson,
  onUpdateMaterial,
  onStartLessonFocus,
}: CurriculumMatrixProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('ALL');
  const [editingMaterial, setEditingMaterial] = useState<MaterialAsset | null>(null);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [historyLesson, setHistoryLesson] = useState<Lesson | null>(null);
  const [showNewSubject, setShowNewSubject] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubDate, setNewSubDate] = useState(() => addDays(todayIso, 20));
  const [newSubPriority, setNewSubPriority] = useState(4);

  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));
  const effectiveSubjectId =
    selectedSubjectId === 'ALL' || subjectMap.has(selectedSubjectId)
      ? selectedSubjectId
      : 'ALL';

  const filteredLessons = state.lessons
    .filter((l) => effectiveSubjectId === 'ALL' || l.subjectId === effectiveSubjectId)
    .sort((a, b) => {
      if (a.subjectId !== b.subjectId) return a.subjectId.localeCompare(b.subjectId);
      return a.orderIndex - b.orderIndex;
    });

  const handleAddSubject = () => {
    if (!newSubName.trim()) return;
    const color = SUBJECT_COLORS[state.subjects.length % SUBJECT_COLORS.length];
    onAddSubject({
      id: generateId('sub'),
      name: newSubName.trim(),
      examDate: newSubDate,
      color,
      priority: newSubPriority,
    });
    setNewSubName('');
    setShowNewSubject(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Tantárgyak & Leckék Mátrix
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Kövesd a 4 alapformátum elkészültségét (PDF, Kártya/Kvíz, Térkép, Audió) és az ismétlési köröket.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap shrink-0">
          <button
            onClick={() => setShowNewSubject((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Új tantárgy</span>
          </button>

          <button
            id="btn-bulk-import"
            onClick={() =>
              onOpenBulkImport(selectedSubjectId === 'ALL' ? undefined : selectedSubjectId)
            }
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2 text-sm font-semibold text-teal-800 transition hover:bg-teal-100 cursor-pointer"
          >
            <ListPlus className="h-4 w-4" />
            <span>Tömeges import</span>
          </button>

          <button
            id="btn-add-lesson-matrix"
            onClick={() =>
              onOpenWizard(selectedSubjectId === 'ALL' ? undefined : selectedSubjectId)
            }
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Új lecke</span>
          </button>
        </div>
      </div>

      {/* Add Subject inline drawer */}
      {showNewSubject && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/40 p-4">
          <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Tantárgy neve
              </label>
              <input
                type="text"
                placeholder="pl. Makroökonómia I."
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Vizsga dátuma
              </label>
              <input
                type="date"
                value={newSubDate}
                onChange={(e) => setNewSubDate(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                value={newSubPriority}
                onChange={(e) => setNewSubPriority(Number(e.target.value))}
                className="rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-sm"
                title="Prioritás (1-5)"
              >
                {[1, 2, 3, 4, 5].map((p) => (
                  <option key={p} value={p}>
                    P{p}
                  </option>
                ))}
              </select>
              <button
                onClick={handleAddSubject}
                className="flex-1 rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                Mentés
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subject Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSelectedSubjectId('ALL')}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            selectedSubjectId === 'ALL'
              ? 'border-stone-900 bg-stone-900 text-white'
              : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
          }`}
        >
          Minden tantárgy ({state.lessons.length})
        </button>

        {state.subjects.map((sub) => {
          const count = state.lessons.filter((l) => l.subjectId === sub.id).length;
          const readiness = computeSubjectReadiness(state.lessons, sub.id);
          const active = selectedSubjectId === sub.id;
          return (
            <button
              key={sub.id}
              onClick={() => setSelectedSubjectId(sub.id)}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: active ? '#FFFFFF' : sub.color }}
              />
              <span>{sub.name}</span>
              <span className={`font-mono text-[11px] ${active ? 'opacity-90' : 'text-stone-400'}`}>
                {count} • {readiness}%
              </span>
            </button>
          );
        })}

        {selectedSubjectId !== 'ALL' && subjectMap.has(selectedSubjectId) && (
          <div className="ml-auto flex items-center gap-1.5">
            <button
              id="btn-edit-selected-subject"
              type="button"
              onClick={() => {
                const sub = subjectMap.get(selectedSubjectId);
                if (sub) setEditingSubject(sub);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Szerkesztés</span>
            </button>

            <button
              id="btn-delete-selected-subject"
              type="button"
              onClick={() => {
                const sub = subjectMap.get(selectedSubjectId);
                if (sub) onRequestDeleteSubject(sub);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Tantárgy törlése</span>
            </button>
          </div>
        )}
      </div>

      {/* Lessons Table */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-bold tracking-wider text-stone-500 uppercase">
                <th className="px-4 py-3">Lecke / Előadás</th>
                <th className="px-3 py-3">Súlyozás</th>
                <th className="px-3 py-3 text-center">PDF</th>
                <th className="px-3 py-3 text-center">Kártya</th>
                <th className="px-3 py-3 text-center">Térkép</th>
                <th className="px-3 py-3 text-center">Audió</th>
                <th className="px-3 py-3">Tudásszint</th>
                <th className="px-3 py-3">Ismétlés</th>
                <th className="px-4 py-3 text-right">Művelet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredLessons.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-stone-500">
                    Nincs lecke ebben a tantárgyban. Adj hozzá egyet a „Vezetett hozzáadás” gombbal.
                  </td>
                </tr>
              ) : (
                filteredLessons.map((lesson: Lesson) => {
                  const subject = subjectMap.get(lesson.subjectId);
                  return (
                    <tr
                      key={lesson.id}
                      className="transition hover:bg-stone-50/70"
                    >
                      <td className="px-4 py-3">
                        <div className="flex flex-col">
                          {selectedSubjectId === 'ALL' && subject && (
                            <span
                              className="text-[11px] font-semibold"
                              style={{ color: subject.color }}
                            >
                              {subject.name}
                            </span>
                          )}
                          <span className="font-semibold text-stone-900">
                            {lesson.title}
                          </span>
                          <span className="text-[11px] text-stone-400">
                            {lesson.estimatedBlocks > 1
                              ? `${getCompletedDeepStudyCount(state.sessions, lesson.id)}/${lesson.estimatedBlocks} blokk kész`
                              : `${lesson.estimatedBlocks} Pomodoro blokk`}
                          </span>
                          {lesson.progressBookmark?.trim() && (
                            <span className="truncate max-w-[260px] text-[10px] font-medium text-teal-700">
                              Könyvjelző: {lesson.progressBookmark}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${WEIGHT_BADGE[lesson.weight]}`}
                        >
                          {WEIGHT_LABELS[lesson.weight]}
                        </span>
                      </td>

                      {MATERIAL_TYPES.map((type) => {
                        const mat = state.materials.find(
                          (m) => m.lessonId === lesson.id && m.type === type,
                        );
                        const Icon = MATERIAL_ICONS[type];
                        const status: MaterialStatus = mat?.status ?? 'MISSING';

                        return (
                          <td key={type} className="px-2 py-3 text-center">
                            {mat && (
                              <button
                                onClick={() => setEditingMaterial(mat)}
                                title={`${MATERIAL_LABELS[type]} — ${
                                  status === 'READY'
                                    ? 'Kész'
                                    : status === 'SKIPPED_BY_WEIGHT'
                                      ? 'Súly miatt kihagyva'
                                      : 'Hiányzik'
                                }`}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition cursor-pointer ${
                                  status === 'READY'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    : status === 'SKIPPED_BY_WEIGHT'
                                      ? 'border-stone-100 bg-stone-50 text-stone-300 hover:border-stone-200'
                                      : 'border-dashed border-amber-300 bg-amber-50/50 text-amber-600 hover:bg-amber-100/70'
                                }`}
                              >
                                {status === 'SKIPPED_BY_WEIGHT' ? (
                                  <Minus className="h-3.5 w-3.5" />
                                ) : (
                                  <Icon className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </td>
                        );
                      })}

                      <td className="px-3 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[lesson.status]}`}
                        >
                          {LESSON_STATUS_LABELS[lesson.status]}
                        </span>
                      </td>

                      <td className="px-3 py-3 font-mono text-xs text-stone-600 tabular-nums">
                        {lesson.nextReviewDate ? (
                          <span>
                            {formatShortDate(lesson.nextReviewDate)}{' '}
                            <span className="text-stone-400">
                              (S{lesson.repetitionStage})
                            </span>
                          </span>
                        ) : (
                          <span className="text-stone-300">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onStartLessonFocus(lesson.id)}
                            className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-teal-700 transition hover:bg-teal-50 hover:border-teal-200 cursor-pointer"
                          >
                            Tanulás
                          </button>
                          <button
                            onClick={() => setEditingLesson(lesson)}
                            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
                            title="Lecke szerkesztése"
                            aria-label={`${lesson.title} szerkesztése`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setHistoryLesson(lesson)}
                            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
                            title="Előzménynapló és Feynman-jegyzet"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteLesson(lesson.id)}
                            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            title="Lecke törlése"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Matrix Legend */}
        <div className="flex flex-wrap items-center gap-4 border-t border-stone-100 bg-stone-50/40 px-4 py-2.5 text-[11px] text-stone-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded bg-emerald-200" /> Kész
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded border border-dashed border-amber-400 bg-amber-50" /> Hiányzik
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded bg-stone-200" /> Kihagyva (Pareto súly miatt)
          </span>
          <span className="ml-auto hidden sm:inline">
            Kattints bármelyik ikonra ({MATERIAL_TYPES.map((t) => MATERIAL_SHORT_LABELS[t]).join(', ')}) a link vagy minőséglista szerkesztéséhez.
          </span>
        </div>
      </div>

      {/* Edit Material Modal */}
      {editingMaterial && (() => {
        const lesson = state.lessons.find((l) => l.id === editingMaterial.lessonId);
        const subject = lesson ? subjectMap.get(lesson.subjectId) : undefined;
        return (
          <MaterialEditModal
            material={editingMaterial}
            lesson={lesson}
            subjectName={subject?.name ?? ''}
            onClose={() => setEditingMaterial(null)}
            onSave={(updated) => {
              onUpdateMaterial(updated);
              setEditingMaterial(null);
            }}
          />
        );
      })()}

      {/* Edit Subject Modal */}
      {editingSubject && (
        <SubjectEditModal
          subject={editingSubject}
          onClose={() => setEditingSubject(null)}
          onSave={(updated) => {
            onUpdateSubject(updated);
            setEditingSubject(null);
          }}
        />
      )}

      {/* Edit Lesson Modal */}
      {editingLesson && (
        <LessonEditModal
          lesson={editingLesson}
          subjects={state.subjects}
          onClose={() => setEditingLesson(null)}
          onSave={(updated, syncMaterialWeights) => {
            onUpdateLesson(updated, syncMaterialWeights);
            setEditingLesson(null);
          }}
        />
      )}

      {/* Lesson History & Feynman Notes Modal */}
      {historyLesson && (
        <LessonHistoryModal
          lesson={historyLesson}
          subjectName={subjectMap.get(historyLesson.subjectId)?.name ?? ''}
          onClose={() => setHistoryLesson(null)}
        />
      )}
    </div>
  );
}

function MaterialEditModal({
  material,
  lesson,
  subjectName,
  onClose,
  onSave,
}: {
  material: MaterialAsset;
  lesson?: Lesson;
  subjectName: string;
  onClose: () => void;
  onSave: (m: MaterialAsset) => void;
}) {
  const [status, setStatus] = useState<MaterialStatus>(material.status);
  const [note, setNote] = useState(material.resourceLinkOrNote);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [checklist, setChecklist] = useState<QualityChecklist>(
    material.qualityChecklist ?? {
      hasOutline: false,
      hasBlockSummaries: false,
      hasGlossary: false,
      hasCheckQuestions: false,
    },
  );

  const isPdf = material.type === 'EXPLANATION_PDF';

  const handleCopyPrompt = async () => {
    const prompt = buildExplanationPdfPrompt({
      subjectName,
      lessonTitle: lesson?.title ?? '',
      weight: lesson?.weight ?? 'MEDIUM',
    });
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2400);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-[2px]">
      <div className="animate-fade-in w-full max-w-md rounded-2xl border border-stone-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <h3 className="text-base font-bold text-stone-900">
            {MATERIAL_LABELS[material.type]}
          </h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Státusz
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { v: 'READY', label: 'Kész' },
                  { v: 'MISSING', label: 'Hiányzik' },
                  { v: 'SKIPPED_BY_WEIGHT', label: 'Kihagyva' },
                ] as const
              ).map(({ v, label }) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setStatus(v)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition cursor-pointer ${
                    status === v
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Link / fájlnév / NotebookLM hivatkozás
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="pl. https://notebooklm.google.com/..."
              className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          {isPdf && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-stone-700">
                  Prompt-minőség ellenőrzőlista
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyPrompt()}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 transition hover:bg-teal-100 cursor-pointer"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="h-3 w-3" /> Kimásolva!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> AI-prompt másolása
                    </>
                  )}
                </button>
              </div>
              {(
                [
                  { key: 'hasOutline', label: 'Tematika' },
                  { key: 'hasBlockSummaries', label: 'Blokk-összefoglalók' },
                  { key: 'hasGlossary', label: 'Fogalomtár' },
                  { key: 'hasCheckQuestions', label: 'Ellenőrző kérdések' },
                ] as const
              ).map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }))
                  }
                  className="flex w-full items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50 cursor-pointer"
                >
                  {checklist[key] ? (
                    <CheckSquare className="h-4 w-4 text-emerald-700" />
                  ) : (
                    <Square className="h-4 w-4 text-stone-400" />
                  )}
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-stone-100 px-5 py-3.5">
          <button
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
          >
            Mégse
          </button>
          <button
            onClick={() =>
              onSave({
                ...material,
                status,
                resourceLinkOrNote: note.trim(),
                ...(isPdf ? { qualityChecklist: checklist } : {}),
              })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            Mentés
          </button>
        </div>
      </div>
    </div>
  );
}
