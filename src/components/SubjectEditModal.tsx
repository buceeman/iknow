import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import type { Subject } from '../types/models';
import { SUBJECT_COLORS } from '../lib/constants';

interface SubjectEditModalProps {
  subject: Subject;
  onClose: () => void;
  onSave: (updated: Subject) => void;
}

export function SubjectEditModal({
  subject,
  onClose,
  onSave,
}: SubjectEditModalProps) {
  const [name, setName] = useState(subject.name);
  const [examDate, setExamDate] = useState(subject.examDate);
  const [priority, setPriority] = useState(subject.priority);
  const [color, setColor] = useState(subject.color);

  const handleSave = () => {
    if (!name.trim() || !examDate) return;
    onSave({
      ...subject,
      name: name.trim(),
      examDate,
      priority,
      color,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]">
      <div className="animate-fade-in w-full max-w-md rounded-2xl border border-stone-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Pencil className="h-4 w-4 text-teal-700" />
            <h3 className="text-base font-extrabold text-stone-900">
              Tantárgy szerkesztése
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

        <div className="space-y-4 px-5 py-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Tantárgy neve
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Vizsga dátuma
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Prioritás (1–5)
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
              >
                {[1, 2, 3, 4, 5].map((p) => (
                  <option key={p} value={p}>
                    P{p} {p === 5 ? '(Legfontosabb)' : p === 1 ? '(Alacsony)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Színkód
            </label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full border-2 transition cursor-pointer ${
                    color === c ? 'border-stone-900 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Szín: ${c}`}
                />
              ))}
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
            id="btn-save-subject-edit"
            type="button"
            disabled={!name.trim() || !examDate}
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
