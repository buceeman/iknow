import type { AppState, GistCredentials } from '../types/models';
import { createSeedState } from '../data/seed';
import { GIST_CREDENTIALS_KEY, STORAGE_KEY } from './constants';

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveAppState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as AppState;
    if (!isValidAppState(parsed)) {
      const seed = createSeedState();
      saveAppState(seed);
      return seed;
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to persist AppState to localStorage:', err);
  }
}

export function isValidAppState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.schemaVersion === 'number' &&
    typeof v.updatedAt === 'string' &&
    Array.isArray(v.subjects) &&
    Array.isArray(v.lessons) &&
    Array.isArray(v.materials) &&
    typeof v.scheduleProfile === 'object' &&
    v.scheduleProfile !== null &&
    Array.isArray(v.sessions)
  );
}

export function loadGistCredentials(): GistCredentials {
  try {
    const raw = localStorage.getItem(GIST_CREDENTIALS_KEY);
    if (!raw) return { token: '', gistId: '' };
    const parsed = JSON.parse(raw) as Partial<GistCredentials>;
    return {
      token: typeof parsed.token === 'string' ? parsed.token : '',
      gistId: typeof parsed.gistId === 'string' ? parsed.gistId : '',
    };
  } catch {
    return { token: '', gistId: '' };
  }
}

export function saveGistCredentials(creds: GistCredentials): void {
  try {
    localStorage.setItem(GIST_CREDENTIALS_KEY, JSON.stringify(creds));
  } catch (err) {
    console.error('Failed to persist Gist credentials:', err);
  }
}

export function exportStateAsJsonFile(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const datePart = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `oxipo-backup-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
