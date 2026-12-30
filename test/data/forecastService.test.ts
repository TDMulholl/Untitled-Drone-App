import { readFileSync } from 'fs';

import { defaultData } from '../../src/data/backup';
import type * as Service from '../../src/data/forecastService';
import fakeStorage from './fakeStorage';
import ottawa from '../fixtures/openMeteo-ottawa.json';

jest.mock('expo-sqlite/kv-store', () => require('./fakeStorage'));

const place = { id: '45.421,-75.691', name: 'Ottawa', latitude: 45.421, longitude: -75.691 };
const firstHour = ottawa.hourly.time[0] * 1000;
// Half past the second hour of the forecast.
const start = new Date(firstHour + 90 * 60_000);
const later = (minutes: number) => new Date(start.getTime() + minutes * 60_000);

const kpText = readFileSync('test/fixtures/kp-3-day.txt', 'utf8');
const outlookText = readFileSync('test/fixtures/kp-27-day.txt', 'utf8');
const orbitText = [
  'OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,NORAD_CAT_ID,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT',
  `GPS,2010-022A,${start.toISOString().replace('Z', '')},2.0056,.0121,54.3,220.1,61.2,300.1,36585,0,0,0`,
].join('\n');

type Answers = { weather: unknown; kp: unknown; orbits: unknown };
let answers: Answers;
let requests: string[];
let service: typeof Service;

const count = (name: string) => requests.filter((url) => url.includes(name)).length;

beforeEach(async () => {
  jest.resetModules();
  await fakeStorage.clear();
  answers = { weather: ottawa, kp: kpText, orbits: orbitText };
  requests = [];
  globalThis.fetch = (async (url: string) => {
    requests.push(url);
    const answer = url.includes('open-meteo') ? answers.weather
      : url.includes('celestrak') ? answers.orbits
      : url.includes('27-day') && answers.kp === kpText ? outlookText : answers.kp;
    if (answer === 'offline') throw new TypeError('Network request failed');
    const status = typeof answer === 'number' ? answer : 200;
    const text = typeof answer === 'string' ? answer : JSON.stringify(answer);
    return { ok: status === 200, status, text: async () => text };
  }) as unknown as typeof fetch;
  service = require('../../src/data/forecastService');
});

const get = (now = start, force = false) => service.getPlaceForecast(place, defaultData, { now, force });

test('weather is asked for again after 30 minutes, Kp after 3 hours, orbits after 24', async () => {
  await get();
  await get(later(29));
  expect(count('cape')).toBe(1);
  await get(later(31));
  expect(count('cape')).toBe(2);
  expect(count('3-day')).toBe(1);
  await get(later(181));
  expect(count('3-day')).toBe(2);
  expect(count('celestrak')).toBe(4);
  await get(later(24 * 60 + 1));
  expect(count('celestrak')).toBe(8);
});

test('two calls at once make one request, also when forced', async () => {
  await Promise.all([get(start, true), get(start, true)]);
  expect(count('cape')).toBe(1);
  expect(count('celestrak')).toBe(4);
});

test('force asks for weather again', async () => {
  await get();
  await get(later(1), true);
  expect(count('cape')).toBe(2);
  expect(count('celestrak')).toBe(4);
});

test('the first hour is the one in progress', async () => {
  const forecast = (await get())!;
  expect(forecast.assessments[0].time).toBe(new Date(firstHour + 3600_000).toISOString());
  expect(forecast.weather.hours[0].time).toBe(forecast.assessments[0].time);
  expect(forecast.assessments).toHaveLength(70);
  expect(forecast.kpDaily).toHaveLength(70);
  expect(forecast).toMatchObject({ ageMinutes: 0, freshness: 'fresh', failures: [] });
  expect(forecast.weather.timezone).toBe('America/Toronto');
  expect(forecast.weather.elevationM).toBe(68);
});

test('daylight comes from the place', async () => {
  const forecast = (await get())!;
  const atUtcHour = (hour: number) => forecast.assessments.find(({ time }) => new Date(time).getUTCHours() === hour)!;
  expect(atUtcHour(17).isDaylight).toBe(true);
  expect(atUtcHour(5).isDaylight).toBe(false);
});

test.each([[30, 'fresh'], [6 * 60, 'fresh'], [6 * 60 + 1, 'old'], [24 * 60 + 1, 'expired']] as const)(
  'offline after %d minutes shows the saved copy as %s', async (minutes, freshness) => {
    await get();
    answers = { weather: 'offline', kp: 'offline', orbits: 'offline' };
    const forecast = (await get(later(minutes), true))!;
    expect(forecast).toMatchObject({ ageMinutes: minutes, freshness });
    expect(forecast.failures).toContain('weather');
  });

test('the saved copy survives an app restart', async () => {
  await get();
  jest.resetModules();
  service = require('../../src/data/forecastService');
  answers = { weather: 'offline', kp: 'offline', orbits: 'offline' };
  const forecast = (await get(later(60)))!;
  expect(forecast.ageMinutes).toBe(60);
  expect(forecast.assessments[0].measures.satellites.value).not.toBeNull();
});

test('a removed place loses its saved forecast', async () => {
  await get();
  await service.forgetPlace(place.id);
  answers = { weather: 'offline', kp: 'offline', orbits: 'offline' };
  expect(await get()).toBeNull();
});

test('a Kp failure leaves Kp empty and keeps the rest', async () => {
  answers.kp = 500;
  const forecast = (await get())!;
  expect(forecast.failures).toEqual(['kp']);
  expect(forecast.assessments[0].measures.kp).toEqual({ value: null, level: 'none' });
  expect(forecast.assessments[0].measures.wind.value).not.toBeNull();
});

test('a refusal from the orbit source is not repeated for 24 hours', async () => {
  answers.orbits = 403;
  expect((await get())!.failures).toEqual(['orbits']);
  await get(later(60));
  expect(count('celestrak')).toBe(1);
  answers.orbits = orbitText;
  await get(later(24 * 60 + 1));
  expect(count('celestrak')).toBe(5);
});

test('a lost connection does not count as a refusal', async () => {
  answers.orbits = 'offline';
  await get();
  answers.orbits = orbitText;
  expect((await get(later(5)))!.failures).toEqual([]);
});

test('nothing saved and no connection gives nothing', async () => {
  answers = { weather: 'offline', kp: 'offline', orbits: 'offline' };
  expect(await get()).toBeNull();
});

test('one failed satellite group keeps the others, and only that one is asked for again', async () => {
  const answerAll = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    if (!url.includes('glo-ops')) return answerAll(url);
    requests.push(url);
    throw new TypeError('Network request failed');
  }) as typeof fetch;
  const forecast = (await get())!;
  expect(forecast.failures).toEqual(['orbits']);
  expect(forecast.assessments[0].measures.satellites.value).not.toBeNull();
  globalThis.fetch = answerAll;
  expect((await get(later(5)))!.failures).toEqual([]);
  expect(count('gps-ops')).toBe(1);
  expect(count('glo-ops')).toBe(2);
});

test('the saved copy shows at once with its real age, while new data is on its way', async () => {
  await get();
  const answerAll = globalThis.fetch;
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  globalThis.fetch = (async (url: string) => {
    await gate;
    return answerAll(url);
  }) as typeof fetch;
  const shown: Service.PlaceForecast[] = [];
  // Waits for the first forecast itself, because a slow computer needs more than a fixed time.
  let answer: ReturnType<typeof service.getPlaceForecast> | undefined;
  await new Promise<void>((resolve) => {
    answer = service.getPlaceForecast(place, defaultData, { now: later(7 * 60), onProgress: (forecast) => { shown.push(forecast); resolve(); } });
  });
  expect(shown).toHaveLength(1);
  expect(shown[0]).toMatchObject({ ageMinutes: 7 * 60, freshness: 'old', failures: [] });
  release();
  expect(await answer).toMatchObject({ ageMinutes: 0, freshness: 'fresh' });
});

test('slow satellites do not hold back the weather', async () => {
  const answerAll = globalThis.fetch;
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  globalThis.fetch = (async (url: string) => {
    if (url.includes('celestrak')) await gate;
    return answerAll(url);
  }) as typeof fetch;
  const shown: Service.PlaceForecast[] = [];
  // Waits for the first forecast itself, because a slow computer needs more than a fixed time.
  let answer: ReturnType<typeof service.getPlaceForecast> | undefined;
  await new Promise<void>((resolve) => {
    answer = service.getPlaceForecast(place, defaultData, { now: start, onProgress: (forecast) => { shown.push(forecast); resolve(); } });
  });
  expect(shown[0].assessments[0].measures.wind.value).not.toBeNull();
  release();
  expect((await answer)!.assessments[0].measures.satellites.value).not.toBeNull();
});

test('nothing is announced early when all saved data is new', async () => {
  await get();
  const onProgress = jest.fn();
  await service.getPlaceForecast(place, defaultData, { now: later(5), onProgress });
  expect(onProgress).not.toHaveBeenCalled();
});

test('a full phone still shows the new forecast with its real age', async () => {
  await get();
  // The service has its own copy of the storage module since the last reset.
  const save = jest.spyOn((require('./fakeStorage') as { default: typeof fakeStorage }).default, 'setItem').mockRejectedValue(new Error('disk full'));
  const changed = structuredClone(ottawa);
  changed.hourly.temperature_2m = changed.hourly.temperature_2m.map(() => 33);
  answers.weather = changed;
  const forecast = (await get(later(60)))!;
  save.mockRestore();
  expect(forecast.weather.hours[0].tempC).toBe(33);
  expect(forecast).toMatchObject({ ageMinutes: 0, failures: [] });
});

test('satellites can be counted for a time between two hours', async () => {
  const forecast = (await get())!;
  const [{ time }] = forecast.assessments;
  const between = new Date(Date.parse(time) + 15 * 60_000).toISOString();
  expect(forecast.satellitesAt(time)).toBe(forecast.assessments[0].measures.satellites.value);
  expect(forecast.satellitesAt(between)).not.toBeNull();
});
