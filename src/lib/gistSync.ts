import type { AppState, GistCredentials } from '../types/models';
import { GIST_FILENAME } from './constants';
import { isValidAppState } from './storage';

const GITHUB_API = 'https://api.github.com';

export interface GistFetchResult {
  state: AppState;
  gistUpdatedAt: string;
}

export interface GistSyncError {
  message: string;
  isOffline?: boolean;
}

function getHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
}

/**
 * Tests credentials by fetching the authenticated user or target gist metadata.
 */
export async function testGistConnection(creds: GistCredentials): Promise<{ ok: boolean; message: string }> {
  if (!creds.token.trim()) {
    return { ok: false, message: 'Add meg a GitHub Personal Access Tokent (gist jogosultsággal).' };
  }

  try {
    if (creds.gistId.trim()) {
      const res = await fetch(`${GITHUB_API}/gists/${encodeURIComponent(creds.gistId.trim())}`, {
        headers: getHeaders(creds.token),
      });
      if (!res.ok) {
        return {
          ok: false,
          message: `GitHub API hiba (${res.status}): ellenőrizd a tokent és a Gist ID-t.`,
        };
      }
      return { ok: true, message: 'Sikeres kapcsolat a meglévő Secret Gisttel.' };
    }

    const res = await fetch(`${GITHUB_API}/user`, {
      headers: getHeaders(creds.token),
    });
    if (!res.ok) {
      return {
        ok: false,
        message: `GitHub API hiba (${res.status}): érvénytelen token.`,
      };
    }
    return {
      ok: true,
      message: 'Token érvényes! Első feltöltéskor automatikusan létrejön egy új Secret Gist.',
    };
  } catch {
    return { ok: false, message: 'Hálózati hiba vagy nincs internetkapcsolat.' };
  }
}

/**
 * Downloads the AppState JSON from an existing Secret Gist.
 */
export async function fetchGistState(creds: GistCredentials): Promise<GistFetchResult> {
  if (!creds.token.trim() || !creds.gistId.trim()) {
    throw new Error('Hiányzó GitHub token vagy Gist ID.');
  }

  const res = await fetch(`${GITHUB_API}/gists/${encodeURIComponent(creds.gistId.trim())}`, {
    headers: getHeaders(creds.token),
  });

  if (!res.ok) {
    throw new Error(`Nem sikerült letölteni a Gistet (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    updated_at?: string;
    files?: Record<string, { content?: string; raw_url?: string }>;
  };

  const file = data.files?.[GIST_FILENAME];
  if (!file || typeof file.content !== 'string') {
    throw new Error(`A Gist nem tartalmazza a(z) "${GIST_FILENAME}" fájlt.`);
  }

  const parsed: unknown = JSON.parse(file.content);
  if (!isValidAppState(parsed)) {
    throw new Error('A letöltött JSON szerkezete nem kompatibilis az AppState formátummal.');
  }

  return {
    state: parsed,
    gistUpdatedAt: data.updated_at ?? parsed.updatedAt,
  };
}

/**
 * Uploads AppState to GitHub Secret Gist.
 * If gistId is empty, creates a new Secret Gist and returns the newly assigned ID.
 */
export async function pushGistState(
  creds: GistCredentials,
  state: AppState,
): Promise<{ gistId: string; updatedAt: string }> {
  if (!creds.token.trim()) {
    throw new Error('Hiányzó GitHub token.');
  }

  const payload = {
    description: 'OxIPO Vizsgafelkészítő Rendszer — Privát szinkronizálási mentés',
    public: false,
    files: {
      [GIST_FILENAME]: {
        content: JSON.stringify(state, null, 2),
      },
    },
  };

  const isExisting = Boolean(creds.gistId.trim());
  const url = isExisting
    ? `${GITHUB_API}/gists/${encodeURIComponent(creds.gistId.trim())}`
    : `${GITHUB_API}/gists`;

  const res = await fetch(url, {
    method: isExisting ? 'PATCH' : 'POST',
    headers: getHeaders(creds.token),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Szinkronizálási hiba (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as { id: string; updated_at?: string };
  return {
    gistId: data.id,
    updatedAt: data.updated_at ?? state.updatedAt,
  };
}

/**
 * Checks whether remote state is newer than local state based on ISO updatedAt timestamps.
 */
export function isRemoteNewer(localUpdatedAt: string, remoteUpdatedAt: string): boolean {
  const localMs = Date.parse(localUpdatedAt);
  const remoteMs = Date.parse(remoteUpdatedAt);
  if (Number.isNaN(remoteMs)) return false;
  if (Number.isNaN(localMs)) return true;
  return remoteMs > localMs + 1000; // 1s grace window
}
