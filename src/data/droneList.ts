import Storage from 'expo-sqlite/kv-store';
import { z } from 'zod';

import type { DroneSpec } from '../core/limits';
import { droneSchema } from './backup';
import bundledJson from './drones.json';
import { requestJson, type Fetcher } from './http';

export interface DroneList {
  version: number;
  drones: DroneSpec[];
}

const bundled: DroneList = bundledJson;
const LIST_URL = 'https://raw.githubusercontent.com/TDMulholl/Untitled-Drone-App/main/src/data/drones.json';
const LIST_KEY = 'droneList';
const CHECKED_KEY = 'droneList.checkedAt';
const WEEK_MS = 7 * 24 * 3600_000;

// A judgement call, explained in docs/drone-list.md.
export const commonMakes = ['DJI', 'Autel', 'Potensic', 'HOVERAir', 'Holy Stone', 'Ruko', 'Parrot', 'Skydio', 'FIMI', 'Hubsan'];

const listSchema: z.ZodType<DroneList> = z.object({
  version: z.number().int(),
  drones: z.array(droneSchema).min(1),
}).refine(({ drones }) => new Set(drones.map((drone) => drone.id)).size === drones.length);

export function readDroneList(json: unknown): DroneList | null {
  const result = listSchema.safeParse(json);
  return result.success ? result.data : null;
}

export async function getDroneList(): Promise<DroneList> {
  const text = await Storage.getItem(LIST_KEY);
  const downloaded = text === null ? null : readDroneList(JSON.parse(text));
  // An app update can hold a newer list than the last download.
  return downloaded && downloaded.version > bundled.version ? downloaded : bundled;
}

// Never throws. A failed or older download keeps the current list.
export async function refreshDroneList(fetcher?: Fetcher, now = new Date()): Promise<void> {
  const checkedAt = await Storage.getItem(CHECKED_KEY);
  if (checkedAt && now.getTime() - Date.parse(checkedAt) < WEEK_MS) return;
  try {
    const list = readDroneList(await requestJson(LIST_URL, fetcher));
    await Storage.setItem(CHECKED_KEY, now.toISOString());
    if (list && list.version > (await getDroneList()).version) await Storage.setItem(LIST_KEY, JSON.stringify(list));
  } catch {
    // The next app start tries again.
  }
}

export function makesInOrder(list: DroneList): { common: string[]; others: string[] } {
  const makes = new Set(list.drones.map((drone) => drone.make));
  return {
    common: commonMakes.filter((make) => makes.has(make)),
    others: [...makes].filter((make) => !commonMakes.includes(make)).sort((first, second) => first.localeCompare(second)),
  };
}

// Alphabetical, with "Mini 3" before "Mini 10".
export function modelsOf(list: DroneList, make: string): DroneSpec[] {
  return list.drones.filter((drone) => drone.make === make)
    .sort((first, second) => first.model.localeCompare(second.model, 'en', { numeric: true }));
}

const numberKeys = ['maxWindMs', 'minTempC', 'maxTempC'] as const;

// The list entry for a saved drone, only when its numbers have changed.
export function newerNumbers(saved: DroneSpec, list: DroneList): DroneSpec | null {
  const listed = list.drones.find((drone) => drone.id === saved.id);
  return listed && numberKeys.some((key) => listed[key] !== saved[key]) ? listed : null;
}

export function customDrone(kind: 'other' | 'homemade'): DroneSpec {
  return { id: `custom-${kind}`, make: '', model: '', maxWindMs: 8, minTempC: 0, maxTempC: 40, sourceUrl: null };
}
