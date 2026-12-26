import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  HardDrive,
  RefreshCw,
} from 'lucide-react';
import type { SyncStatus } from '../types/models';

interface SyncBadgeProps {
  status: SyncStatus;
  hasCredentials: boolean;
  lastSyncedAt?: string | null;
  onSyncNow: () => void;
  onOpenConflict: () => void;
  onOpenSettings: () => void;
}

export function SyncBadge({
  status,
  hasCredentials,
  lastSyncedAt,
  onSyncNow,
  onOpenConflict,
  onOpenSettings,
}: SyncBadgeProps) {
  if (status === 'update_available') {
    return (
      <button
        id="btn-sync-conflict"
        onClick={onOpenConflict}
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 cursor-pointer"
        title="Újabb mentés érhető el a GitHub Gisten"
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>Újabb verzió elérhető</span>
      </button>
    );
  }

  let label = 'Helyi mód';
  let icon = <HardDrive className="h-3.5 w-3.5 text-stone-500" />;
  let tone = 'border-stone-200 bg-white text-stone-700';

  if (status === 'syncing') {
    label = 'Szinkronizálás…';
    icon = <RefreshCw className="h-3.5 w-3.5 animate-spin text-teal-700" />;
    tone = 'border-teal-200 bg-teal-50 text-teal-800';
  } else if (status === 'synced') {
    label = 'Szinkronizálva';
    icon = <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />;
    tone = 'border-emerald-200 bg-emerald-50 text-emerald-800';
  } else if (status === 'pending_offline') {
    label = 'Offline (függőben)';
    icon = <CloudOff className="h-3.5 w-3.5 text-amber-700" />;
    tone = 'border-amber-200 bg-amber-50 text-amber-800';
  } else if (status === 'error') {
    label = 'Szinkron hiba';
    icon = <AlertTriangle className="h-3.5 w-3.5 text-rose-700" />;
    tone = 'border-rose-200 bg-rose-50 text-rose-800';
  } else if (hasCredentials) {
    label = 'Gist csatlakoztatva';
    icon = <Cloud className="h-3.5 w-3.5 text-teal-700" />;
    tone = 'border-stone-200 bg-white text-stone-700';
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        id="btn-sync-status"
        onClick={onOpenSettings}
        title={
          lastSyncedAt
            ? `Utoljára szinkronizálva: ${new Date(lastSyncedAt).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}`
            : 'Kattints a szinkronizálási beállításokhoz'
        }
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition hover:border-stone-300 cursor-pointer ${tone}`}
      >
        {icon}
        <span className="hidden sm:inline">{label}</span>
      </button>

      {hasCredentials && (
        <button
          id="btn-sync-now"
          onClick={onSyncNow}
          disabled={status === 'syncing'}
          className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 hover:border-stone-300 disabled:opacity-50 cursor-pointer"
          title="Kézi szinkronizálás a GitHub Gisttel"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${status === 'syncing' ? 'animate-spin' : ''}`} />
          <span className="hidden md:inline">Szinkronizálás</span>
        </button>
      )}
    </div>
  );
}
