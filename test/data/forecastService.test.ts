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
  expect(count('open-meteo')).toBe(1);
  await get(later(31));
  expect(count('open-meteo')).toBe(2);
  expect(count('3-day')).toBe(1);
  await get(later(181));
  expect(count('3-day')).toBe(2);
  expect(count('celestrak')).toBe(4);
  await get(later(24 * 60 + 1));
  expect(count('celestrak')).toBe(8);
});

test('two calls at once make one request, also when forced', async () => {
  await Promise.all([get(start, true), get(start, true)]);
  expect(count('open-meteo')).toBe(1);
  expect(count('celestrak')).toBe(4);
});

test('force asks for weather again', async () => {
  await get();
  await get(later(1), true);
  expect(count('open-meteo')).toBe(2);
  expect(count('celestrak')).toBe(4);
});

test('the first hour is the one in progress', async () => {
  const forecast = (await get())!;
  expect(forecast.assessments[0].time).toBe(new Date(firstHour + 3600_000).toISOString());
  expect(forecast.weather.hours[0].time).toBe(forecast.assessments[0].time);
  expect(forecast.assessments).toHaveLength(71);
  expect(forecast.kpDaily).toHaveLength(71);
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
