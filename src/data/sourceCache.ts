import Storage from 'expo-sqlite/kv-store';

import { SourceError } from './http';

// Keeps the last answer of every source on the phone, with its age.

export interface Stored<Data> {
  data: Data | null;
  fetchedAt: number;
  waitUntil: number | null; // after a refusal or a timeout
}

const memory = new Map<string, Stored<unknown>>();
const running = new Map<string, Promise<boolean>>();

export async function readStored<Data>(key: string): Promise<Stored<Data> | null> {
  const known = memory.get(key);
  if (known) return known as Stored<Data>;
  const text = await Storage.getItem(key);
  if (text === null) return null;
  try {
    const stored = JSON.parse(text) as Stored<Data>;
    memory.set(key, stored);
    return stored;
  } catch {
    return null;
  }
}

async function writeStored(key: string, stored: Stored<unknown>): Promise<void> {
  memory.set(key, stored);
  // On a full phone the new data still works until the app closes.
  await Storage.setItem(key, JSON.stringify(stored)).catch(() => undefined);
}

interface SourceRequest<Data> {
  key: string;
  fetchData: () => Promise<Data>;
  maxAgeMs: number;
  now: number;
  force?: boolean;
  refusalWaitMs?: number;
  timeoutWaitMs?: number;
}

const isNew = (stored: Stored<unknown> | null, maxAgeMs: number, now: number) =>
  stored !== null && stored.data !== null && now - stored.fetchedAt < maxAgeMs;

// Makes sure the saved copy is new enough, and asks for a new one otherwise. Gives false when that failed.
// Calls made at the same time share one request.
export function updateSource<Data>(request: SourceRequest<Data>): Promise<boolean> {
  const { key, fetchData, maxAgeMs, now, force = false, refusalWaitMs = 0, timeoutWaitMs = 0 } = request;
  const current = running.get(key);
  if (current) return current;

  const load = async () => {
    const stored = await readStored<Data>(key);
    if (!force && isNew(stored, maxAgeMs, now)) return true;
    if (stored?.waitUntil && now < stored.waitUntil) return false;
    try {
      await writeStored(key, { data: await fetchData(), fetchedAt: now, waitUntil: null });
      return true;
    } catch (error) {
      const kind = error instanceof SourceError ? error.kind : 'offline';
      const waitMs = kind === 'offline' ? 0 : kind === 'timeout' ? timeoutWaitMs : refusalWaitMs;
      if (waitMs > 0) await writeStored(key, { data: stored?.data ?? null, fetchedAt: stored?.fetchedAt ?? 0, waitUntil: now + waitMs });
      return false;
    }
  };
  const promise = load().finally(() => running.delete(key));
  running.set(key, promise);
  return promise;
}

export async function removeStored(key: string): Promise<void> {
  memory.delete(key);
  await Storage.removeItem(key);
}
