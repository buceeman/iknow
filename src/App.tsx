import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Moon,
  Sun,
  Timer,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  AppState,
  AppView,
  FeynmanRating,
  GistCredentials,
  Lesson,
  MaterialAsset,
  ReplanReport,
  StudySession,
  Subject,
  SyncStatus,
} from './types/models';
import { createSeedState } from './data/seed';
import { getRecommendedMaterialTypes } from './lib/constants';
import { generateId, isPastSleepCutoff, toISODate } from './lib/dateUtils';
import { applyLessonRating, applySessionCompletion, runDynamicReplan } from './lib/scheduler';
import {
  loadAppState,
  loadGistCredentials,
  saveAppState,
  saveGistCredentials,
} from './lib/storage';
import { fetchGistState, isRemoteNewer, pushGistState } from './lib/gistSync';
import { SyncBadge } from './components/SyncBadge';
import { TodayDashboard } from './components/TodayDashboard';
import { CurriculumMatrix } from './components/CurriculumMatrix';
import { FocusPlayer } from './components/FocusPlayer';
import { ScheduleSettings } from './components/ScheduleSettings';
import { GuidePage } from './components/GuidePage';
import { GuidedLessonModal } from './components/GuidedLessonModal';
import { BulkImportModal } from './components/BulkImportModal';
import { ExamSimulatorModal } from './components/ExamSimulatorModal';

const LAST_SYNCED_KEY = 'oxipo_last_synced_at';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Napi Irányítópult', icon: LayoutDashboard },
  { id: 'curriculum', label: 'Tantárgyak & Leckék', icon: BookOpen },
  { id: 'focus', label: 'Fókusz Mód', icon: Timer },
  { id: 'schedule', label: 'Kapacitás & Sync', icon: CalendarClock },
  { id: 'guide', label: 'Útmutató', icon: HelpCircle },
];

interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [credentials, setCredentials] = useState<GistCredentials>(() => loadGistCredentials());
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_SYNCED_KEY);
    } catch {
      return null;
    }
  });
  const [todayIso] = useState(() => toISODate(new Date()));
  const [nowClock, setNowClock] = useState(() => new Date());

  const [view, setView] = useState<AppView>('dashboard');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDefaultSubjectId, setWizardDefaultSubjectId] = useState<string | undefined>(
    undefined,
  );
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [bulkDefaultSubjectId, setBulkDefaultSubjectId] = useState<string | undefined>(
    undefined,
  );
  const [examSimulatorOpen, setExamSimulatorOpen] = useState(false);
  const [subjectPendingDelete, setSubjectPendingDelete] = useState<Subject | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('oxipo_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [lastReport, setLastReport] = useState<ReplanReport | null>(null);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => {
    const creds = loadGistCredentials();
    return creds.token && creds.gistId ? 'syncing' : 'local';
  });
  const [pendingRemoteState, setPendingRemoteState] = useState<AppState | null>(null);
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const isFirstAutoSyncRef = useRef(true);
  const lastPushedUpdatedAtRef = useRef<string>(state.updatedAt);

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, undoLabel: undo ? 'Visszavonás' : undefined, onUndo: undo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, undo ? 5500 : 3200);
  }, []);

  const recordSyncedAt = useCallback((iso: string) => {
    setLastSyncedAt(iso);
    try {
      localStorage.setItem(LAST_SYNCED_KEY, iso);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Refresh clock once per minute for sleep cutoff indicator
  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Persist every AppState change immediately to localStorage
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Apply light/dark theme class to document root and persist
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('oxipo_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Reset scroll position when switching views so sticky header never hides page title
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);

  // Check for newer remote backup on initial app launch
  useEffect(() => {
    const creds = loadGistCredentials();
    if (!creds.token || !creds.gistId) return;

    let cancelled = false;

    fetchGistState(creds)
      .then((res) => {
        if (cancelled) return;
        const local = loadAppState();
        if (isRemoteNewer(local.updatedAt, res.state.updatedAt)) {
          setPendingRemoteState(res.state);
          setSyncStatus('update_available');
          setShowConflictModal(true);
        } else {
          setSyncStatus('synced');
          recordSyncedAt(new Date().toISOString());
        }
      })
      .catch(() => {
        if (cancelled) return;
        setSyncStatus(navigator.onLine ? 'error' : 'pending_offline');
      });

    return () => {
      cancelled = true;
    };
  }, [recordSyncedAt]);

  const updateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => updater(prev));
  }, []);

  const handleSaveCredentials = useCallback((creds: GistCredentials) => {
    setCredentials(creds);
    saveGistCredentials(creds);
    if (!creds.token) setSyncStatus('local');
  }, []);

  const handlePushGist = useCallback(
    async (stateToPush?: AppState, silent = false) => {
      const targetState = stateToPush ?? state;
      if (!credentials.token) return;
      if (!navigator.onLine) {
        setSyncStatus('pending_offline');
        if (!silent) showToast('Offline mód: helyileg mentve, szinkronizálás függőben.');
        return;
      }

      setSyncStatus('syncing');
      try {
        const res = await pushGistState(credentials, targetState);
        if (res.gistId !== credentials.gistId) {
          const nextCreds = { ...credentials, gistId: res.gistId };
          setCredentials(nextCreds);
          saveGistCredentials(nextCreds);
        }
        lastPushedUpdatedAtRef.current = targetState.updatedAt;
        recordSyncedAt(new Date().toISOString());
        setSyncStatus('synced');
        if (!silent) showToast('Sikeresen szinkronizálva a GitHub Secret Gisttel.');
      } catch {
        setSyncStatus(navigator.onLine ? 'error' : 'pending_offline');
        if (!silent) showToast('Szinkronizálási hiba — a helyi mentés biztonságban van.');
      }
    },
    [credentials, state, showToast, recordSyncedAt],
  );

  // Debounced automatic background Gist sync (6s after state changes)
  useEffect(() => {
    if (isFirstAutoSyncRef.current) {
      isFirstAutoSyncRef.current = false;
      return;
    }
    if (!credentials.token || !credentials.gistId) return;
    if (showConflictModal || pendingRemoteState) return;
    if (state.updatedAt === lastPushedUpdatedAtRef.current) return;

    const timerId = window.setTimeout(() => {
      void handlePushGist(state, true);
    }, 6000);

    return () => window.clearTimeout(timerId);
  }, [
    state,
    credentials.token,
    credentials.gistId,
    showConflictModal,
    pendingRemoteState,
    handlePushGist,
  ]);

  const handlePullGist = useCallback(async () => {
    if (!credentials.token || !credentials.gistId) return;
    setSyncStatus('syncing');
    try {
      const res = await fetchGistState(credentials);
      lastPushedUpdatedAtRef.current = res.state.updatedAt;
      setState(res.state);
      setPendingRemoteState(null);
      setShowConflictModal(false);
      setSyncStatus('synced');
      recordSyncedAt(new Date().toISOString());
      showToast('Felhős mentés sikeresen betöltve.');
    } catch {
      setSyncStatus(navigator.onLine ? 'error' : 'pending_offline');
      showToast('Nem sikerült letölteni a Gist mentést.');
    }
  }, [credentials, showToast, recordSyncedAt]);

  const handleReplan = () => {
    const { sessions, report } = runDynamicReplan(state);
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      sessions,
    }));
    setLastReport(report);
    showToast(`Újratervezés kész: ${report.totalPlanned} blokk elosztva.`);
  };

  const handleCreateLesson = (lesson: Lesson, materials: MaterialAsset[]) => {
    setState((prev) => {
      const next: AppState = {
        ...prev,
        updatedAt: new Date().toISOString(),
        lessons: [...prev.lessons, lesson],
        materials: [...prev.materials, ...materials],
      };
      const { sessions, report } = runDynamicReplan(next);
      setLastReport(report);
      return { ...next, sessions };
    });
    showToast(`„${lesson.title}” hozzáadva és ütemezve.`);
  };

  const handleBulkCreateLessons = (newLessons: Lesson[], newMaterials: MaterialAsset[]) => {
    setState((prev) => {
      const next: AppState = {
        ...prev,
        updatedAt: new Date().toISOString(),
        lessons: [...prev.lessons, ...newLessons],
        materials: [...prev.materials, ...newMaterials],
      };
      const { sessions, report } = runDynamicReplan(next);
      setLastReport(report);
      return { ...next, sessions };
    });
    showToast(`${newLessons.length} lecke importálva és ütemezve.`);
  };

  const handleExamRateLesson = (lessonId: string, rating: FeynmanRating) => {
    updateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      lessons: prev.lessons.map((lesson) =>
        lesson.id === lessonId
          ? applyLessonRating(
              lesson,
              { recallScore: null, feynmanRating: rating },
              todayIso,
              'EXAM_SIM',
            )
          : lesson,
      ),
    }));
    showToast('Vizsgaszimuláció eredménye mentve — ismétlés frissítve.');
  };

  const handleUpdateLessonNotes = useCallback(
    (
      lessonId: string,
      patch: {
        feynmanNotes?: string;
        cornellCues?: string;
        cornellSummary?: string;
        progressBookmark?: string;
      },
    ) => {
      updateState((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        lessons: prev.lessons.map((l) =>
          l.id === lessonId ? { ...l, ...patch } : l,
        ),
      }));
    },
    [updateState],
  );

  const handleAddSubject = (subject: Subject) => {
    updateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      subjects: [...prev.subjects, subject],
    }));
    showToast(`Tantárgy hozzáadva: ${subject.name}`);
  };

  const handleUpdateSubject = (updated: Subject) => {
    updateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      subjects: prev.subjects.map((s) => (s.id === updated.id ? updated : s)),
    }));
    showToast(`Tantárgy frissítve: ${updated.name}`);
  };

  const handleDeleteSubject = (subjectId: string) => {
    const target = state.subjects.find((s) => s.id === subjectId);
    const removedLessonIds = new Set(
      state.lessons.filter((l) => l.subjectId === subjectId).map((l) => l.id),
    );
    const activeBelongsToDeleted = activeSessionId
      ? state.sessions.some(
          (s) => s.id === activeSessionId && removedLessonIds.has(s.lessonId),
        )
      : false;

    updateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      subjects: prev.subjects.filter((s) => s.id !== subjectId),
      lessons: prev.lessons.filter((l) => l.subjectId !== subjectId),
      materials: prev.materials.filter((m) => !removedLessonIds.has(m.lessonId)),
      sessions: prev.sessions.filter((s) => !removedLessonIds.has(s.lessonId)),
    }));

    if (activeBelongsToDeleted) {
      setActiveSessionId(null);
      setView('curriculum');
    }

    setSubjectPendingDelete(null);
    showToast(
      target
        ? `„${target.name}” és kapcsolódó leckéi törölve.`
        : 'Tantárgy törölve.',
    );
  };

  const handleUpdateLesson = (updated: Lesson, syncMaterialWeights: boolean) => {
    const recommended = syncMaterialWeights
      ? getRecommendedMaterialTypes(updated.weight)
      : null;

    updateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      lessons: prev.lessons.map((l) => (l.id === updated.id ? updated : l)),
      materials: recommended
        ? prev.materials.map((m) => {
            if (m.lessonId !== updated.id || m.status === 'READY') return m;
            return {
              ...m,
              status: recommended.includes(m.type) ? 'MISSING' : 'SKIPPED_BY_WEIGHT',
            };
          })
        : prev.materials,
    }));
    showToast(`„${updated.title}” frissítve.`);
  };

  const handleDeleteLesson = (lessonId: string) => {
    const removedLesson = state.lessons.find((l) => l.id === lessonId);
    if (!removedLesson) return;
    const removedMaterials = state.materials.filter((m) => m.lessonId === lessonId);
    const removedSessions = state.sessions.filter((s) => s.lessonId === lessonId);

    updateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      lessons: prev.lessons.filter((l) => l.id !== lessonId),
      materials: prev.materials.filter((m) => m.lessonId !== lessonId),
      sessions: prev.sessions.filter((s) => s.lessonId !== lessonId),
    }));

    showToast(`„${removedLesson.title}” törölve.`, () => {
      updateState((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        lessons: [...prev.lessons, removedLesson],
        materials: [...prev.materials, ...removedMaterials],
        sessions: [...prev.sessions, ...removedSessions],
      }));
      showToast('Lecke visszaállítva.');
    });
  };

  const handleUpdateMaterial = (updated: MaterialAsset) => {
    updateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      materials: prev.materials.map((m) => (m.id === updated.id ? updated : m)),
    }));
  };

  const handleSkipSession = (sessionId: string) => {
    updateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      sessions: prev.sessions.map((s) =>
        s.id === sessionId ? { ...s, status: 'SKIPPED' } : s,
      ),
    }));
    showToast('Blokk kihagyva — kattints az Újratervezés gombra az eltoláshoz.');
  };

  const handleCompleteLightSession = (sessionId: string) => {
    const nextState = applySessionCompletion(
      state,
      sessionId,
      { recallScore: null, feynmanRating: null },
      todayIso,
    );
    setState(nextState);
    if (credentials.token) {
      void handlePushGist(nextState, true);
    }
    showToast('Blokk lezárva (az olvasás/audió önmagában nem zárja le a leckét).');
  };

  const handleCompleteWithGate = (
    sessionId: string,
    payload: { recallScore: number | null; feynmanRating: FeynmanRating | null },
  ) => {
    const nextState = applySessionCompletion(state, sessionId, payload, todayIso);
    setState(nextState);
    setActiveSessionId(null);
    setView('dashboard');
    if (credentials.token) {
      void handlePushGist(nextState, true);
    }
    showToast('Aktív felidézés rögzítve — következő ismétlés ütemezve!');
  };

  const handleStartLessonFocus = (lessonId: string) => {
    const existing = state.sessions.find(
      (s) =>
        s.lessonId === lessonId &&
        s.status === 'PLANNED' &&
        (s.sessionType === 'DEEP_STUDY' || s.sessionType === 'SPACED_REVIEW'),
    );
    if (existing) {
      setActiveSessionId(existing.id);
      setView('focus');
      return;
    }

    const lesson = state.lessons.find((l) => l.id === lessonId);
    const sessionType =
      lesson &&
      (lesson.status === 'NEEDS_REVIEW' ||
        lesson.status === 'PROCESSED' ||
        lesson.status === 'MASTERED')
        ? 'SPACED_REVIEW'
        : 'DEEP_STUDY';

    const newSession: StudySession = {
      id: generateId('ses'),
      date: todayIso,
      orderInDay: state.sessions.filter((s) => s.date === todayIso).length + 1,
      lessonId,
      sessionType,
      status: 'PLANNED',
      recallScore: null,
      feynmanRating: null,
    };
    updateState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      sessions: [...prev.sessions, newSession],
    }));
    setActiveSessionId(newSession.id);
    setView('focus');
  };

  const pastCutoff = isPastSleepCutoff(state.scheduleProfile.sleepCutoffTime, nowClock);
  const activeSession = activeSessionId
    ? state.sessions.find((s) => s.id === activeSessionId) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1917] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-stone-200 bg-white">
        <div className="flex items-center gap-2.5 px-6 py-5 border-b border-stone-100">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold tracking-tight text-stone-900">
              OxIPO Tanulás
            </p>
            <p className="text-[11px] font-medium text-stone-500">
              Vizsgafelkészítő Rendszer
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                onClick={() => setView(id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-900'
                    : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-teal-700' : 'text-stone-400'}`}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-stone-100 p-4 text-[11px] text-stone-500 leading-relaxed">
          <p className="font-bold text-stone-700">OxIPO képlet</p>
          <p>Organizáció × [Input + Process + Output]</p>
          <p className="mt-1 text-stone-400">Pareto 80/20 • Active Recall • +1/+3/+7</p>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col lg:pl-64 pb-20 lg:pb-8">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-stone-200 bg-[#F8F7F4]/90 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="text-sm font-extrabold text-stone-900">OxIPO</span>
          </div>

          <div className="hidden lg:block text-xs font-medium text-stone-500">
            Aktív vizsgaidőszak • {state.subjects.length} tantárgy • {state.lessons.length} lecke
          </div>

          <div className="flex items-center gap-2">
            <SyncBadge
              status={syncStatus}
              hasCredentials={Boolean(credentials.token)}
              lastSyncedAt={lastSyncedAt}
              onSyncNow={() => void handlePushGist()}
              onOpenConflict={() => setShowConflictModal(true)}
              onOpenSettings={() => setView('schedule')}
            />

            <button
              id="btn-theme-toggle"
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition hover:border-stone-300 hover:bg-stone-50 cursor-pointer"
              title={theme === 'dark' ? 'Világos mód' : 'Sötét mód'}
              aria-label={theme === 'dark' ? 'Váltás világos módra' : 'Váltás sötét módra'}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-stone-600" />
              )}
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8">
          {view === 'dashboard' && (
            <TodayDashboard
              state={state}
              todayIso={todayIso}
              pastCutoff={pastCutoff}
              lastReport={lastReport}
              onDismissReport={() => setLastReport(null)}
              onReplan={handleReplan}
              onStartSession={(session) => {
                setActiveSessionId(session.id);
                setView('focus');
              }}
              onStartLessonFocus={handleStartLessonFocus}
              onSkipSession={handleSkipSession}
              onCompleteLightSession={handleCompleteLightSession}
              onOpenWizard={() => {
                setWizardDefaultSubjectId(undefined);
                setWizardOpen(true);
              }}
              onOpenExamSimulator={() => setExamSimulatorOpen(true)}
            />
          )}

          {view === 'curriculum' && (
            <CurriculumMatrix
              state={state}
              todayIso={todayIso}
              onOpenWizard={(subId) => {
                setWizardDefaultSubjectId(subId);
                setWizardOpen(true);
              }}
              onOpenBulkImport={(subId) => {
                setBulkDefaultSubjectId(subId);
                setBulkImportOpen(true);
              }}
              onAddSubject={handleAddSubject}
              onUpdateSubject={handleUpdateSubject}
              onRequestDeleteSubject={(sub) => setSubjectPendingDelete(sub)}
              onUpdateLesson={handleUpdateLesson}
              onDeleteLesson={handleDeleteLesson}
              onUpdateMaterial={handleUpdateMaterial}
              onStartLessonFocus={handleStartLessonFocus}
            />
          )}

          {view === 'focus' && (
            <FocusPlayer
              state={state}
              todayIso={todayIso}
              activeSession={activeSession}
              onExit={() => {
                setActiveSessionId(null);
                setView('dashboard');
              }}
              onSelectSession={(s) => setActiveSessionId(s.id)}
              onUpdateLessonNotes={handleUpdateLessonNotes}
              onCompleteWithGate={handleCompleteWithGate}
            />
          )}

          {view === 'schedule' && (
            <ScheduleSettings
              state={state}
              todayIso={todayIso}
              credentials={credentials}
              lastSyncedAt={lastSyncedAt}
              onUpdateState={updateState}
              onSaveCredentials={handleSaveCredentials}
              onPushGist={() => handlePushGist()}
              onPullGist={handlePullGist}
              onImportState={(imported) => {
                setState(imported);
                showToast('Adatok importálva.');
              }}
              onResetDemoData={() => {
                setState(createSeedState());
                setLastReport(null);
                showToast('Mintaadatok visszaállítva.');
              }}
              onRequestDeleteSubject={(sub) => setSubjectPendingDelete(sub)}
            />
          )}

          {view === 'guide' && (
            <GuidePage
              onNavigate={(target) => setView(target)}
              onOpenWizard={() => {
                setWizardDefaultSubjectId(undefined);
                setWizardOpen(true);
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-stone-200 bg-white lg:hidden">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              onClick={() => setView(id)}
              className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold transition cursor-pointer ${
                active ? 'text-teal-700' : 'text-stone-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-full px-1">{label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Guided Lesson Creation Wizard */}
      {wizardOpen && (
        <GuidedLessonModal
          subjects={state.subjects}
          defaultSubjectId={wizardDefaultSubjectId}
          existingLessons={state.lessons}
          onClose={() => setWizardOpen(false)}
          onCreate={handleCreateLesson}
        />
      )}

      {/* Bulk Syllabus Import Modal */}
      {bulkImportOpen && (
        <BulkImportModal
          subjects={state.subjects}
          defaultSubjectId={bulkDefaultSubjectId}
          existingLessons={state.lessons}
          onClose={() => setBulkImportOpen(false)}
          onImport={handleBulkCreateLessons}
        />
      )}

      {/* Exam Simulator (Tételhúzó) Modal */}
      {examSimulatorOpen && (
        <ExamSimulatorModal
          state={state}
          onClose={() => setExamSimulatorOpen(false)}
          onRateLesson={handleExamRateLesson}
        />
      )}

      {/* Subject Delete Confirmation Modal */}
      {subjectPendingDelete && (() => {
        const lessonIds = new Set(
          state.lessons
            .filter((l) => l.subjectId === subjectPendingDelete.id)
            .map((l) => l.id),
        );
        const lessonCount = lessonIds.size;
        const sessionCount = state.sessions.filter((s) =>
          lessonIds.has(s.lessonId),
        ).length;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]">
            <div className="animate-fade-in w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center gap-2 text-rose-700">
                <Trash2 className="h-5 w-5" />
                <h2 className="text-base font-extrabold text-stone-900">
                  Tantárgy törlése
                </h2>
              </div>
              <p className="mt-2 text-sm text-stone-600">
                Biztosan törölni szeretnéd a(z){' '}
                <strong className="text-stone-900">{subjectPendingDelete.name}</strong>{' '}
                tantárgyat? Ez a művelet a következő elemeket is véglegesen eltávolítja:
              </p>
              <ul className="mt-3 space-y-1 rounded-xl border border-rose-200 bg-rose-50/50 px-4 py-3 text-xs font-medium text-rose-900">
                <li>• {lessonCount} lecke és csatolt tananyagaik</li>
                <li>• {sessionCount} ütemezett vagy befejezett tanulási blokk</li>
              </ul>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSubjectPendingDelete(null)}
                  className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Mégse
                </button>
                <button
                  id="btn-confirm-delete-subject"
                  type="button"
                  onClick={() => handleDeleteSubject(subjectPendingDelete.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-800 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Végleges törlés
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Cloud Sync Conflict Resolution Modal */}
      {showConflictModal && pendingRemoteState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]">
          <div className="animate-fade-in w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-base font-extrabold text-stone-900">
                Újabb mentés elérhető a felhőben
              </h2>
            </div>
            <p className="mt-2 text-sm text-stone-600">
              A GitHub Secret Gist frissebb állapotot tartalmaz, mint ez az eszköz. Melyiket
              szeretnéd megtartani?
            </p>
            <div className="mt-3 rounded-xl bg-stone-50 p-3 font-mono text-[11px] text-stone-600 space-y-1">
              <p>Helyi: {state.updatedAt.slice(0, 19).replace('T', ' ')}</p>
              <p>Felhős: {pendingRemoteState.updatedAt.slice(0, 19).replace('T', ' ')}</p>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => {
                  setPendingRemoteState(null);
                  setShowConflictModal(false);
                  setSyncStatus('local');
                }}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                Helyi megtartása
              </button>
              <button
                onClick={() => {
                  lastPushedUpdatedAtRef.current = pendingRemoteState.updatedAt;
                  setState(pendingRemoteState);
                  setPendingRemoteState(null);
                  setShowConflictModal(false);
                  setSyncStatus('synced');
                  recordSyncedAt(new Date().toISOString());
                  showToast('Újabb felhős mentés betöltve.');
                }}
                className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                Újabb mentés betöltése
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast (with optional Undo action) */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold text-white shadow-lg lg:bottom-6 animate-fade-in">
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              id="btn-toast-undo"
              type="button"
              onClick={toast.onUndo}
              className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:bg-teal-500 cursor-pointer"
            >
              <Undo2 className="h-3 w-3" />
              {toast.undoLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
