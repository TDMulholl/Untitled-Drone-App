import Storage from 'expo-sqlite/kv-store';

import { assessHour, type Assessment } from '../core/assess';
import { countSatellites, type Orbit, type OrbitSet } from '../core/satellites';
import { isDaylightHour } from '../core/sun';
import type { Forecast } from '../core/types';
import { findAvailableWindows, findWindows, type FlyingWindow } from '../core/windows';
import type { SavedData } from './backup';
import { SourceError } from './http';
import { fetchKp, kpAt, type KpForecast } from './kp';
import { fetchForecast } from './openMeteo';
import { fetchOrbitGroup, orbitGroups } from './orbits';
import type { Place } from './placeSearch';

export type Source = 'weather' | 'kp' | 'orbits';

export interface PlaceForecast {
  assessments: Assessment[]; // from the hour in progress onwards
  weather: Forecast; // the same hours as assessments
  kpDaily: boolean[]; // true where Kp is one value for the whole day
  windows: FlyingWindow[];
  availableWindows: FlyingWindow[] | null; // inside the pilot's own times, or null when none are set
  ageMinutes: number;
  freshness: 'fresh' | 'old' | 'expired';
  failures: Source[];
}

interface Stored<Data> {
  data: Data | null;
  fetchedAt: number;
  waitUntil: number | null; // after a refusal or a timeout
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const WEATHER_MAX_AGE_MS = 30 * MINUTE_MS;
const KP_MAX_AGE_MS = 3 * HOUR_MS;
const ORBITS_MAX_AGE_MS = 24 * HOUR_MS;
// CelesTrak refuses a second download of the same file within two hours, and the first may have reached it.
const ORBITS_TIMEOUT_WAIT_MS = 2 * HOUR_MS;
const OLD_MINUTES = 6 * 60;
const EXPIRED_MINUTES = 24 * 60;

const memory = new Map<string, Stored<unknown>>();
const running = new Map<string, Promise<boolean>>();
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
function updateSource<Data>(request: SourceRequest<Data>): Promise<boolean> {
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

const orbitKey = (group: string) => `orbits.${group}`;

// Asks for one group at a time and stops at the first problem, as CelesTrak requests.
async function updateOrbits(now: number): Promise<boolean> {
  for (const group of orbitGroups) {
    const isUpdated = await updateSource({
      key: orbitKey(group), fetchData: () => fetchOrbitGroup(group), maxAgeMs: ORBITS_MAX_AGE_MS, now,
      refusalWaitMs: ORBITS_MAX_AGE_MS, timeoutWaitMs: ORBITS_TIMEOUT_WAIT_MS,
    });
    if (!isUpdated) return false;
  }
  return true;
}

let joinedOrbits: { version: string; orbits: OrbitSet } | null = null;

// Puts the saved groups together. The result is kept, because preparing orbits is slow.
async function readOrbits(): Promise<OrbitSet | null> {
  const groups = await Promise.all(orbitGroups.map((group) => readStored<Orbit[]>(orbitKey(group))));
  const usable = groups.filter((group) => group !== null && group.data !== null) as (Stored<Orbit[]> & { data: Orbit[] })[];
  if (usable.length === 0) return null;
  const version = groups.map((group) => (group?.data ? group.fetchedAt : 0)).join(' ');
  if (joinedOrbits?.version !== version) {
    const satellites = [...new Map(usable.flatMap(({ data }) => data).map((orbit) => [orbit.id, orbit])).values()];
    const newest = Math.max(...usable.map(({ fetchedAt }) => fetchedAt));
    joinedOrbits = { version, orbits: { fetchedAt: new Date(newest).toISOString(), satellites } };
  }
  return joinedOrbits.orbits;
}

const letScreenUpdate = () => new Promise((resolve) => setTimeout(resolve, 0));

// Counting satellites for 14 days takes a phone a second or two, so it pauses after each day of hours.
async function getSatelliteCounts(place: Place, weather: Forecast, orbits: OrbitSet | null) {
  const key = `${place.id} ${orbits?.fetchedAt} ${orbits?.satellites.length}`;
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

const KP_KEY = 'kp';
const forecastKey = (placeId: string) => `forecast.${placeId}`;

export async function forgetPlace(placeId: string): Promise<void> {
  memory.delete(forecastKey(placeId));
  await Storage.removeItem(forecastKey(placeId));
}

// Works out the result from the saved copies alone.
async function buildForecast(place: Place, saved: SavedData, now: number, failures: Source[]): Promise<PlaceForecast | null> {
  const [weather, kp, orbits] = await Promise.all([
    readStored<Forecast>(forecastKey(place.id)), readStored<KpForecast>(KP_KEY), readOrbits(),
  ]);
  if (!weather?.data) return null;

  const hours = weather.data.hours.filter((hour) => Date.parse(hour.time) + HOUR_MS > now);
  const current: Forecast = { ...weather.data, hours };
  const counts = await getSatelliteCounts(place, current, orbits);
  const kpValues = hours.map((hour) => (kp?.data ? kpAt(kp.data, hour.time) : null));
  const assessments = hours.map((hour, index) => assessHour(hour, {
    kp: kpValues[index]?.value ?? null,
    satellites: counts.get(hour.time) ?? null,
    isDaylight: isDaylightHour(place.latitude, place.longitude, hour.time),
  }, saved.settings));

  const ageMinutes = Math.max(0, Math.floor((now - weather.fetchedAt) / MINUTE_MS));
  return {
    assessments,
    weather: current,
    kpDaily: kpValues.map((value) => value?.daily ?? false),
    windows: findWindows(assessments, saved.settings.daylightOnly),
    availableWindows: findAvailableWindows(assessments, saved.settings, weather.data.timezone),
    ageMinutes,
    freshness: ageMinutes > EXPIRED_MINUTES ? 'expired' : ageMinutes > OLD_MINUTES ? 'old' : 'fresh',
    failures,
  };
}

interface ForecastOptions {
  force?: boolean;
  now?: Date;
  // Gets the saved copy, and then the new weather, while slower sources are still loading.
  onProgress?: (forecast: PlaceForecast) => void;
}

export async function getPlaceForecast(place: Place, saved: SavedData, options: ForecastOptions = {}): Promise<PlaceForecast | null> {
  const now = (options.now ?? new Date()).getTime();
  const { force, onProgress } = options;
  const isUpdated: Partial<Record<Source, boolean>> = {};
  const note = (source: Source, update: Promise<boolean>) => update.then((result) => { isUpdated[source] = result; });
  const weather = note('weather', updateSource({
    key: forecastKey(place.id), fetchData: () => fetchForecast(place), maxAgeMs: WEATHER_MAX_AGE_MS, now, force,
  }));
  const others = Promise.all([
    note('kp', updateSource({ key: KP_KEY, fetchData: fetchKp, maxAgeMs: KP_MAX_AGE_MS, now })),
    note('orbits', updateOrbits(now)),
  ]);
  const build = () => {
    const failures = (['weather', 'kp', 'orbits'] as const).filter((source) => isUpdated[source] === false);
    return buildForecast(place, saved, now, failures);
  };
  const isLoading = (sources: Source[]) => sources.some((source) => isUpdated[source] === undefined);
  const announce = async (sources: Source[]) => {
    if (!onProgress) return;
    // Gives saved copies the time to be read, so nothing is announced when no request is needed.
    await letScreenUpdate();
    if (!isLoading(sources)) return;
    const early = await build();
    if (early && isLoading(sources)) onProgress(early);
  };

  await announce(['weather', 'kp', 'orbits']);
  await weather;
  await announce(['kp', 'orbits']);
  await others;
  return build();
}
