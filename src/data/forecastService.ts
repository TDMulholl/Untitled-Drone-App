import Storage from 'expo-sqlite/kv-store';

import { assessHour, type Assessment } from '../core/assess';
import { countSatellites, type OrbitSet } from '../core/satellites';
import { isDaylightHour } from '../core/sun';
import type { Forecast } from '../core/types';
import { findWindows, type FlyingWindow } from '../core/windows';
import type { SavedData } from './backup';
import { SourceError } from './http';
import { fetchKp, kpAt, type KpForecast } from './kp';
import { fetchForecast } from './openMeteo';
import { fetchOrbits } from './orbits';
import type { Place } from './placeSearch';

export type Source = 'weather' | 'kp' | 'orbits';

export interface PlaceForecast {
  assessments: Assessment[]; // from the hour in progress onwards
  weather: Forecast; // the same hours as assessments
  kpDaily: boolean[]; // true where Kp is one value for the whole day
  windows: FlyingWindow[];
  ageMinutes: number;
  freshness: 'fresh' | 'old' | 'expired';
  failures: Source[];
}

interface Stored<Data> {
  data: Data | null;
  fetchedAt: number;
  refusedAt: number | null;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const WEATHER_MAX_AGE_MS = 30 * MINUTE_MS;
const KP_MAX_AGE_MS = 3 * HOUR_MS;
const ORBITS_MAX_AGE_MS = 24 * HOUR_MS;
const OLD_MINUTES = 6 * 60;
const EXPIRED_MINUTES = 24 * 60;

const memory = new Map<string, Stored<unknown>>();
const running = new Map<string, Promise<{ data: unknown; failed: boolean }>>();
const satelliteCounts = new Map<string, Map<string, number | null>>();

async function readStored<Data>(key: string): Promise<Stored<Data> | null> {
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
  await Storage.setItem(key, JSON.stringify(stored));
}

interface SourceRequest<Data> {
  key: string;
  fetchData: () => Promise<Data>;
  maxAgeMs: number;
  now: number;
  force?: boolean;
  waitAfterRefusalMs?: number;
}

// Gives the saved copy while it is new enough, and otherwise asks for a new one.
// Calls made at the same time share one request.
function getSource<Data>(request: SourceRequest<Data>): Promise<{ data: Data | null; failed: boolean }> {
  const { key, fetchData, maxAgeMs, now, force = false, waitAfterRefusalMs = 0 } = request;
  const current = running.get(key);
  if (current) return current as Promise<{ data: Data | null; failed: boolean }>;

  const load = async () => {
    const stored = await readStored<Data>(key);
    const isNew = stored !== null && stored.data !== null && now - stored.fetchedAt < maxAgeMs;
    if (isNew && !force) return { data: stored.data, failed: false };
    const refusedAt = stored?.refusedAt ?? null;
    if (refusedAt !== null && now - refusedAt < waitAfterRefusalMs) return { data: stored?.data ?? null, failed: true };
    try {
      const data = await fetchData();
      await writeStored(key, { data, fetchedAt: now, refusedAt: null });
      return { data, failed: false };
    } catch (error) {
      const wasRefused = error instanceof SourceError && error.kind !== 'offline';
      if (wasRefused && waitAfterRefusalMs > 0) {
        await writeStored(key, { data: stored?.data ?? null, fetchedAt: stored?.fetchedAt ?? 0, refusedAt: now });
      }
      return { data: stored?.data ?? null, failed: true };
    }
  };
  const promise = load().finally(() => running.delete(key));
  running.set(key, promise);
  return promise;
}

const letScreenUpdate = () => new Promise((resolve) => setTimeout(resolve, 0));

// Counting satellites for 14 days takes a phone a second or two, so it pauses after each day of hours.
async function getSatelliteCounts(place: Place, weather: Forecast, orbits: OrbitSet | null) {
  const key = `${place.id} ${orbits?.fetchedAt}`;
  const counts = satelliteCounts.get(key) ?? new Map<string, number | null>();
  if (!orbits) return counts;
  if (!satelliteCounts.has(key)) {
    for (const oldKey of satelliteCounts.keys()) if (oldKey.startsWith(`${place.id} `)) satelliteCounts.delete(oldKey);
    satelliteCounts.set(key, counts);
  }
  let counted = 0;
  for (const { time } of weather.hours) {
    if (counts.has(time)) continue;
    counts.set(time, countSatellites(orbits, place.latitude, place.longitude, weather.elevationM, time));
    counted += 1;
    if (counted % 24 === 0) await letScreenUpdate();
  }
  return counts;
}

const forecastKey = (placeId: string) => `forecast.${placeId}`;

export async function forgetPlace(placeId: string): Promise<void> {
  memory.delete(forecastKey(placeId));
  await Storage.removeItem(forecastKey(placeId));
}

export async function getPlaceForecast(
  place: Place, saved: SavedData, options: { force?: boolean; now?: Date } = {},
): Promise<PlaceForecast | null> {
  const now = (options.now ?? new Date()).getTime();
  const [weather, kp, orbits] = await Promise.all([
    getSource<Forecast>({
      key: forecastKey(place.id), fetchData: () => fetchForecast(place), maxAgeMs: WEATHER_MAX_AGE_MS, now, force: options.force,
    }),
    getSource<KpForecast>({ key: 'kp', fetchData: fetchKp, maxAgeMs: KP_MAX_AGE_MS, now }),
    getSource<OrbitSet>({
      key: 'orbits', fetchData: fetchOrbits, maxAgeMs: ORBITS_MAX_AGE_MS, now, waitAfterRefusalMs: ORBITS_MAX_AGE_MS,
    }),
  ]);
  if (!weather.data) return null;

  const stored = await readStored<Forecast>(forecastKey(place.id));
  const hours = weather.data.hours.filter((hour) => Date.parse(hour.time) + HOUR_MS > now);
  const current: Forecast = { ...weather.data, hours };
  const counts = await getSatelliteCounts(place, current, orbits.data);
  const kpValues = hours.map((hour) => (kp.data ? kpAt(kp.data, hour.time) : null));
  const assessments = hours.map((hour, index) => assessHour(hour, {
    kp: kpValues[index]?.value ?? null,
    satellites: counts.get(hour.time) ?? null,
    isDaylight: isDaylightHour(place.latitude, place.longitude, hour.time),
  }, saved.settings));

  const ageMinutes = Math.max(0, Math.floor((now - (stored?.fetchedAt ?? now)) / MINUTE_MS));
  const failures = ([['weather', weather], ['kp', kp], ['orbits', orbits]] as const)
    .filter(([, source]) => source.failed).map(([name]) => name);
  return {
    assessments,
    weather: current,
    kpDaily: kpValues.map((value) => value?.daily ?? false),
    windows: findWindows(assessments, saved.settings.daylightOnly),
    ageMinutes,
    freshness: ageMinutes > EXPIRED_MINUTES ? 'expired' : ageMinutes > OLD_MINUTES ? 'old' : 'fresh',
    failures,
  };
}
