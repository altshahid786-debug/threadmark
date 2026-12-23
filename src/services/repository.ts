import { APP_CONFIG } from '../config';
import { createSeedState } from '../data/seedData';
import type { WorkspaceState } from '../types';

/**
 * Clean repository adapter interface so local IndexedDB/localStorage
 * can later be swapped for Supabase, Firestore, or Postgres without touching UI code.
 */
export interface WorkspaceRepository {
  load(): Promise<WorkspaceState>;
  save(state: WorkspaceState): Promise<void>;
  reset(): Promise<WorkspaceState>;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(APP_CONFIG.IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(APP_CONFIG.IDB_STORE)) {
          db.createObjectStore(APP_CONFIG.IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(): Promise<WorkspaceState | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(APP_CONFIG.IDB_STORE, 'readonly');
      const store = tx.objectStore(APP_CONFIG.IDB_STORE);
      const req = store.get(APP_CONFIG.STORAGE_KEY);
      req.onsuccess = () => resolve((req.result as WorkspaceState) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(state: WorkspaceState): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(APP_CONFIG.IDB_STORE, 'readwrite');
      const store = tx.objectStore(APP_CONFIG.IDB_STORE);
      store.put(state, APP_CONFIG.STORAGE_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export const localWorkspaceRepository: WorkspaceRepository = {
  async load(): Promise<WorkspaceState> {
    // Prefer IndexedDB for larger PDF/text source caches, fallback cleanly to localStorage
    const fromIdb = await idbGet();
    if (fromIdb && Array.isArray(fromIdb.projects) && fromIdb.projects.length > 0) {
      return fromIdb;
    }
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceState;
        if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted storage
    }
    const seed = createSeedState();
    await this.save(seed);
    return seed;
  },

  async save(state: WorkspaceState): Promise<void> {
    const ok = await idbSet(state);
    try {
      localStorage.setItem(APP_CONFIG.STORAGE_KEY, JSON.stringify(state));
    } catch {
      if (!ok) {
        // swallow gracefully in restricted storage environments
      }
    }
  },

  async reset(): Promise<WorkspaceState> {
    const seed = createSeedState();
    await this.save(seed);
    return seed;
  },
};
