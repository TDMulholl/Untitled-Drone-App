import type * as Alerts from '../../src/data/alerts';
import fakeStorage from './fakeStorage';
import { fakeFetch } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('./fakeStorage'));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.2.3' } } }));

const ottawa = { id: '45.421,-75.691', name: 'Ottawa', latitude: 45.42149, longitude: -75.69101 };
const now = new Date('2027-01-02T17:00:00.000Z');
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

// Same shape as a real answer of 29 December 2026. The id is outside the properties.
const snowfall = {
  id: 'alert-1', alert_code: 'SFW', alert_type: 'warning',
  alert_name_en: 'snowfall warning', alert_short_name_en: 'Snowfall',
  alert_text_en: 'Heavy snow is expected.\n\nWhat:\nSnowfall amounts of 15 cm.  \n\n###\n',
  publication_datetime: '2027-01-02T15:12:00Z', validity_datetime: '2027-01-02T20:00:00Z',
  event_end_datetime: '2027-01-03T06:00:00Z', expiration_datetime: '2027-01-03T07:12:00Z',
  risk_colour_en: 'yellow', confidence_en: 'High', impact_en: 'Moderate',
  feature_name_en: 'Ottawa North - Kanata - Orléans', province: 'ON', status_en: 'issued',
};
const answer = (...alerts: object[]) => ({ type: 'FeatureCollection', features: alerts.map((alert) => {
  const { id, ...properties } = alert as typeof snowfall;
  return { type: 'Feature', id, geometry: null, properties };
}) });

let alerts: typeof Alerts;
beforeEach(async () => {
  jest.resetModules();
  await fakeStorage.clear();
  alerts = require('../../src/data/alerts');
});

const get = (time = now, force = false) => alerts.getAlerts(ottawa, { now: time, force });

test('an alert keeps its official words exactly', async () => {
  globalThis.fetch = fakeFetch(answer(snowfall));
  expect(await get()).toEqual({
    alerts: [{
      id: 'alert-1', name: 'snowfall warning', area: 'Ottawa North - Kanata - Orléans', text: snowfall.alert_text_en,
      issued: '2027-01-02T15:12:00.000Z', starts: '2027-01-02T20:00:00.000Z', ends: '2027-01-03T06:00:00.000Z', expires: '2027-01-03T07:12:00.000Z',
      colour: 'yellow', impact: 'Moderate', confidence: 'High',
    }],
    hasFailed: false, checkedAt: now.toISOString(),
  });
});

test('the request has rounded coordinates, the app name and no cache header', async () => {
  const fetcher = fakeFetch(answer());
  globalThis.fetch = fetcher;
  await get();
  const [address, options] = fetcher.mock.calls[0] as unknown as [string, { headers: Record<string, string> }];
  const url = new URL(address);
  expect(url.origin + url.pathname).toBe('https://api.weather.gc.ca/collections/weather-alerts/items');
  expect(url.searchParams.get('bbox')).toBe('-75.692,45.420,-75.690,45.422');
  expect(url.searchParams.get('lang')).toBe('en');
  expect(options.headers).toEqual({ 'User-Agent': 'UntitledDroneApp/1.2.3' });
});

test('alerts are kept for 10 minutes, unless asked for again', async () => {
  const fetcher = fakeFetch(answer(snowfall));
  globalThis.fetch = fetcher;
  await get();
  await get(later(9));
  expect(fetcher).toHaveBeenCalledTimes(1);
  await get(later(9), true);
  expect(fetcher).toHaveBeenCalledTimes(2);
  await get(later(20));
  expect(fetcher).toHaveBeenCalledTimes(3);
});

test('expired, ended and cancelled alerts are left out', async () => {
  globalThis.fetch = fakeFetch(answer(
    { ...snowfall, id: 'expired', expiration_datetime: '2027-01-02T16:59:00Z' }, { ...snowfall, id: 'ended', status_en: 'ended' },
    { ...snowfall, id: 'cancelled', status_en: 'Cancelled' }, { ...snowfall, id: 'continued', status_en: 'continued' },
  ));
  expect((await get()).alerts.map(({ id }) => id)).toEqual(['continued']);
});

test('a saved alert shows offline until it expires, and the app says that the check failed', async () => {
  globalThis.fetch = fakeFetch(answer(snowfall));
  await get();
  globalThis.fetch = jest.fn(async () => { throw new TypeError('Network request failed'); });
  expect(await get(later(60))).toMatchObject({ alerts: [{ id: 'alert-1' }], hasFailed: true, checkedAt: now.toISOString() });
  expect(await get(later(24 * 60))).toEqual({ alerts: [], hasFailed: true, checkedAt: now.toISOString() });
});

test('the most serious colour comes first', async () => {
  globalThis.fetch = fakeFetch(answer(
    { ...snowfall, id: 'statement', risk_colour_en: null }, snowfall, { ...snowfall, id: 'orange', risk_colour_en: 'orange' }, { ...snowfall, id: 'red', risk_colour_en: 'Red' },
  ));
  expect((await get()).alerts.map(({ id }) => id)).toEqual(['red', 'orange', 'alert-1', 'statement']);
});

test('missing details do not hide an alert', async () => {
  globalThis.fetch = fakeFetch(answer({
    ...snowfall, impact_en: null, confidence_en: null, event_end_datetime: null, expiration_datetime: 'unknown', status_en: null, feature_name_en: null,
  }));
  expect((await get()).alerts[0]).toMatchObject({ name: 'snowfall warning', impact: null, confidence: null, ends: null, expires: null, area: null });
});

test('an answer that is not a list of alerts counts as a failure', async () => {
  globalThis.fetch = fakeFetch({ error: 'x' });
  expect(await get()).toEqual({ alerts: [], hasFailed: true, checkedAt: null });
});

test('places outside Canada are never sent', async () => {
  const fetcher = fakeFetch(answer());
  globalThis.fetch = fetcher;
  const sydney = { id: 'sydney', name: 'Sydney', latitude: -33.87, longitude: 151.21 };
  expect(await alerts.getAlerts(sydney, { now })).toEqual({ alerts: [], hasFailed: false, checkedAt: null });
  expect(fetcher).not.toHaveBeenCalled();
});

test('a removed place loses its saved alerts', async () => {
  globalThis.fetch = fakeFetch(answer(snowfall));
  await get();
  await alerts.forgetAlerts(ottawa.id);
  globalThis.fetch = jest.fn(async () => { throw new TypeError('Network request failed'); });
  expect((await get()).alerts).toEqual([]);
});
