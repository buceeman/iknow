import { useRef, useState } from 'react';
import {
  Cloud,
  Download,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppState, GistCredentials, Subject } from '../types/models';
import { DAY_LABELS, DAY_ORDER } from '../lib/constants';
import { testGistConnection } from '../lib/gistSync';
import { exportStateAsJsonFile, isValidAppState } from '../lib/storage';

interface ScheduleSettingsProps {
  state: AppState;
  todayIso: string;
  credentials: GistCredentials;
  lastSyncedAt: string | null;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onSaveCredentials: (creds: GistCredentials) => void;
  onPushGist: () => Promise<void>;
  onPullGist: () => Promise<void>;
  onImportState: (imported: AppState) => void;
  onResetDemoData: () => void;
  onRequestDeleteSubject: (subject: Subject) => void;
}

export function ScheduleSettings({
  state,
  todayIso,
  credentials,
  lastSyncedAt,
  onUpdateState,
  onSaveCredentials,
  onPushGist,
  onPullGist,
  onImportState,
  onResetDemoData,
  onRequestDeleteSubject,
}: ScheduleSettingsProps) {
  const [tokenInput, setTokenInput] = useState(credentials.token);
  const [gistIdInput, setGistIdInput] = useState(credentials.gistId);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busySync, setBusySync] = useState(false);

  const [overrideDate, setOverrideDate] = useState(todayIso);
  const [overrideMax, setOverrideMax] = useState(0);
  const [overrideNote, setOverrideNote] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveCreds = () => {
    const cleaned = { token: tokenInput.trim(), gistId: gistIdInput.trim() };
    onSaveCredentials(cleaned);
    setTestMsg({
      ok: true,
      text: 'Hitelesítési adatok elmentve a böngésző helyi tárolójába (localStorage).',
    });
  };

  const handleTest = async () => {
    setBusySync(true);
    const cleaned = { token: tokenInput.trim(), gistId: gistIdInput.trim() };
    onSaveCredentials(cleaned);
    const res = await testGistConnection(cleaned);
    setTestMsg({ ok: res.ok, text: res.message });
    setBusySync(false);
  };

  const handleAddOverride = () => {
    if (!overrideDate) return;
    onUpdateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      scheduleProfile: {
        ...prev.scheduleProfile,
        dailyOverrides: [
          ...prev.scheduleProfile.dailyOverrides.filter((o) => o.date !== overrideDate),
          {
            date: overrideDate,
            maxSessions: Math.max(0, Math.min(12, overrideMax)),
            note: overrideNote.trim() || undefined,
          },
        ].sort((a, b) => a.date.localeCompare(b.date)),
      },
    }));
    setOverrideNote('');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidAppState(parsed)) {
        setTestMsg({ ok: false, text: 'A fájl nem érvényes OxIPO JSON mentés.' });
        return;
      }
      onImportState(parsed);
      setTestMsg({ ok: true, text: 'JSON biztonsági mentés sikeresen betöltve.' });
    } catch {
      setTestMsg({ ok: false, text: 'Hiba a JSON fájl olvasásakor.' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
          Naptár, Kapacitás & Szinkronizáció
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Állítsd be a heti terhelhetőséget, az alvásvédelmi időpontot és a privát GitHub Secret Gist mentést.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Weekly Capacity Editor */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="text-base font-bold text-stone-900">Heti terhelhetőségi sablon</h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Zsúfolt napokon az ütemező főként könnyű audió és ismétlő blokkokat tervez be.
          </p>

          <div className="mt-4 divide-y divide-stone-100">
            {DAY_ORDER.map((day) => {
              const cap = state.scheduleProfile.weeklyCapacity[day];
              return (
                <div
                  key={day}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <span className="w-24 text-sm font-semibold text-stone-800">
                    {DAY_LABELS[day]}
                  </span>

                  <div className="flex items-center gap-2">
                    <label className="text-xs text-stone-500">Max blokk:</label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={cap.maxSessions}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(10, Number(e.target.value) || 0));
                        onUpdateState((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          scheduleProfile: {
                            ...prev.scheduleProfile,
                            weeklyCapacity: {
                              ...prev.scheduleProfile.weeklyCapacity,
                              [day]: { ...cap, maxSessions: val },
                            },
                          },
                        }));
                      }}
                      className="w-16 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-center font-mono text-sm tabular-nums focus:border-teal-600 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateState((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        scheduleProfile: {
                          ...prev.scheduleProfile,
                          weeklyCapacity: {
                            ...prev.scheduleProfile.weeklyCapacity,
                            [day]: { ...cap, isBusyDay: !cap.isBusyDay },
                          },
                        },
                      }))
                    }
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      cap.isBusyDay
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-stone-200 bg-white text-stone-500 hover:bg-stone-50'
                    }`}
                  >
                    {cap.isBusyDay ? 'Zsúfolt nap' : 'Szabadabb'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pomodoro, Sleep Cutoff & Exam Dates */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="text-base font-bold text-stone-900">
              Pomodoro és Alvásvédelem
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                  Pomodoro ciklus
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {([25, 40] as const).map((focus) => {
                    const active = state.scheduleProfile.pomodoroConfig.focusMinutes === focus;
                    return (
                      <button
                        key={focus}
                        type="button"
                        onClick={() =>
                          onUpdateState((prev) => ({
                            ...prev,
                            updatedAt: new Date().toISOString(),
                            scheduleProfile: {
                              ...prev.scheduleProfile,
                              pomodoroConfig: {
                                focusMinutes: focus,
                                shortBreakMinutes: focus === 25 ? 5 : 10,
                                longBreakMinutes: focus === 25 ? 15 : 30,
                              },
                            },
                          }))
                        }
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                          active
                            ? 'border-teal-700 bg-teal-50 text-teal-900'
                            : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        {focus} / {focus === 25 ? 5 : 10} perc
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                  <Moon className="h-3.5 w-3.5 text-stone-500" />
                  Esti alvásvédelem (Cutoff)
                </label>
                <input
                  type="time"
                  value={state.scheduleProfile.sleepCutoffTime}
                  onChange={(e) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      updatedAt: new Date().toISOString(),
                      scheduleProfile: {
                        ...prev.scheduleProfile,
                        sleepCutoffTime: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Daily Overrides */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="text-base font-bold text-stone-900">
              Egyedi naptári napok felülírása
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <input
                type="date"
                value={overrideDate}
                onChange={(e) => setOverrideDate(e.target.value)}
                className="rounded-lg border border-stone-200 bg-stone-50/50 px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                min={0}
                max={12}
                value={overrideMax}
                onChange={(e) => setOverrideMax(Number(e.target.value) || 0)}
                placeholder="Max blokk"
                className="rounded-lg border border-stone-200 bg-stone-50/50 px-2.5 py-1.5 font-mono text-xs"
              />
              <button
                onClick={handleAddOverride}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Hozzáadás
              </button>
            </div>
            <input
              type="text"
              placeholder="Megjegyzés (pl. Vizsganap / Pihenőnap)"
              value={overrideNote}
              onChange={(e) => setOverrideNote(e.target.value)}
              className="mt-2 w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-1.5 text-xs"
            />

            {state.scheduleProfile.dailyOverrides.length > 0 && (
              <ul className="mt-3 divide-y divide-stone-100">
                {state.scheduleProfile.dailyOverrides.map((ov) => (
                  <li
                    key={ov.date}
                    className="flex items-center justify-between py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-stone-800">{ov.date}</span>
                      <span className="ml-2 text-stone-500">
                        max {ov.maxSessions} blokk {ov.note ? `• ${ov.note}` : ''}
                      </span>
                    </div>
                    <button
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          scheduleProfile: {
                            ...prev.scheduleProfile,
                            dailyOverrides: prev.scheduleProfile.dailyOverrides.filter(
                              (x) => x.date !== ov.date,
                            ),
                          },
                        }))
                      }
                      className="rounded p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Subject Exam Dates Editor */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-base font-bold text-stone-900">Tantárgyi vizsgadátumok</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {state.subjects.map((sub) => (
            <div
              key={sub.id}
              className="rounded-xl border border-stone-100 bg-stone-50/60 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: sub.color }}
                  />
                  <span className="truncate text-xs font-bold text-stone-900">{sub.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onRequestDeleteSubject(sub)}
                  className="shrink-0 rounded-lg p-1 text-stone-400 transition hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  title={`${sub.name} törlése`}
                  aria-label={`${sub.name} törlése`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="date"
                value={sub.examDate}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    updatedAt: new Date().toISOString(),
                    subjects: prev.subjects.map((s) =>
                      s.id === sub.id ? { ...s, examDate: e.target.value } : s,
                    ),
                  }))
                }
                className="mt-2 w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
          ))}
        </div>
      </section>

      {/* GitHub Secret Gist Sync & JSON Backup */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-teal-700" />
            <h2 className="text-base font-bold text-stone-900">
              GitHub Secret Gist Szinkronizáció & Backup
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500">
            <Shield className="h-3.5 w-3.5" /> Token kizárólag localStorage-ban tárolva
          </span>
        </div>

        {lastSyncedAt && (
          <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
            Utoljára szinkronizálva:{' '}
            <span className="font-mono">
              {new Date(lastSyncedAt).toLocaleTimeString('hu-HU', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>{' '}
            • Automatikus háttérszinkron aktív (6 mp késleltetés)
          </p>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              GitHub Personal Access Token (csak <code>gist</code> jog)
            </label>
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="ghp_..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Secret Gist ID (opcionális — üresen automatikusan létrejön)
            </label>
            <input
              type="text"
              value={gistIdInput}
              onChange={(e) => setGistIdInput(e.target.value)}
              placeholder="pl. a1b2c3d4e5f6..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {testMsg && (
          <div
            className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-medium ${
              testMsg.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            {testMsg.text}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            onClick={handleSaveCreds}
            className="rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800 cursor-pointer"
          >
            Adatok mentése
          </button>
          <button
            onClick={handleTest}
            disabled={busySync}
            className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            Kapcsolat tesztelése
          </button>
          <button
            onClick={onPushGist}
            disabled={!credentials.token}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:bg-stone-200 disabled:text-stone-500 disabled:cursor-not-allowed cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" /> Feltöltés a Gistre
          </button>
          <button
            onClick={onPullGist}
            disabled={!credentials.token || !credentials.gistId}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Letöltés a Gistről
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => exportStateAsJsonFile(state)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> JSON Export
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> JSON Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <button
            onClick={onResetDemoData}
            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Mintaadatok visszaállítása
          </button>
        </div>
      </section>
    </div>
  );
}
