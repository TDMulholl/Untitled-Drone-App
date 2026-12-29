import { localTime } from '../../src/core/localTime';
import { windAt } from '../../src/core/wind';
import { fetchForecast, parseForecast } from '../../src/data/openMeteo';
import calgary from '../fixtures/openMeteo-calgary.json';
import ottawa from '../fixtures/openMeteo-ottawa.json';
import { fakeFetch } from './helpers';

const fetchedAt = '2026-12-29T01:00:00.000Z';
const place = { id: 'ottawa', name: 'Ottawa', latitude: 45.42117, longitude: -75.69812 };
const parse = (json: unknown) => parseForecast('place', json, fetchedAt);

test('hours use UTC times and internal units', () => {
  const json = structuredClone(ottawa);
  json.hourly.visibility[0] = 12800;
  const forecast = parse(json);
  expect(forecast).toMatchObject({ placeId: 'place', fetchedAt, elevationM: 68, timezone: 'America/Toronto' });
  expect(forecast.hours).toHaveLength(72);
  expect(forecast.hours[0].time).toBe(new Date(json.hourly.time[0] * 1000).toISOString());
  expect(forecast.hours[0].visibilityKm).toBeCloseTo(12.8);
  expect(forecast.hours[0].tempC).toBe(json.hourly.temperature_2m[0]);
  expect(forecast.hours[0].winds[0]).toEqual({
    heightM: 10, speedMs: json.hourly.wind_speed_10m[0], directionDeg: json.hourly.wind_direction_10m[0],
  });
});

test('Calgary ignores pressure levels near and under the ground', () => {
  const forecast = parse(calgary);
  expect(forecast.elevationM).toBe(1049);
  for (const hour of forecast.hours) {
    const heights = hour.winds.map((wind) => wind.heightM);
    expect(heights).toEqual([...heights].sort((first, second) => first - second));
    expect(heights.slice(0, 3)).toEqual([10, 80, 120]);
    expect(heights.filter((height) => height > 120 && height < 150)).toEqual([]);
    expect(windAt(hour.winds, 122)).not.toBeNull();
    expect(windAt(hour.winds, 1500)).not.toBeNull();
    expect(heights.filter((height) => height > 1500).length).toBeLessThanOrEqual(1);
  }
});

test('missing values stay missing, and a wind with a missing part is dropped', () => {
  const json = JSON.parse(JSON.stringify(ottawa));
  json.hourly.temperature_2m[0] = null;
  json.hourly.wind_direction_80m[0] = null;
  delete json.hourly.cloud_cover;
  const hour = parse(json).hours[0];
  expect(hour.tempC).toBeNull();
  expect(hour.cloudPct).toBeNull();
  expect(hour.winds.some((wind) => wind.heightM === 80)).toBe(false);
});

test('the day the clocks change has 23 different hours', () => {
  const json = structuredClone(ottawa);
  const midnight = Date.parse('2027-03-14T05:00:00Z') / 1000;
  json.hourly.time = json.hourly.time.map((_time, index) => midnight + index * 3600);
  const hours = parse(json).hours.map((hour) => localTime(hour.time, 'America/Toronto'));
  const clocks = hours.filter((hour) => hour.dayKey === '2027-03-14').map((hour) => hour.clock);
  expect(clocks).toHaveLength(23);
  expect(new Set(clocks).size).toBe(23);
  expect(clocks).not.toContain('2:00');
});

test('the request asks for 14 days and rounds the coordinates', async () => {
  const fetcher = fakeFetch(ottawa);
  await fetchForecast(place, fetcher);
  const url = new URL(fetcher.mock.calls[0][0] as string);
  expect(url.searchParams.get('latitude')).toBe('45.421');
  expect(url.searchParams.get('longitude')).toBe('-75.698');
  expect(url.searchParams.get('forecast_days')).toBe('14');
  expect(url.searchParams.get('wind_speed_unit')).toBe('ms');
  expect(url.searchParams.get('hourly')).toContain('geopotential_height_500hPa');
});

test.each([
  ['a limit message', { error: true, reason: 'Daily API request limit exceeded.' }, 429, 'limit'],
  ['another error message', { error: true, reason: 'Something else' }, 400, 'server'],
  ['no hourly part', { elevation: 1, timezone: 'UTC' }, 200, 'badData'],
  ['uneven lists', { elevation: 1, timezone: 'UTC', hourly: { time: [1, 2], temperature_2m: [1] } }, 200, 'badData'],
  ['text that is not JSON', '<html>', 200, 'badData'],
  ['a server fault', '', 503, 'server'],
])('%s', async (_name, body, status, kind) => {
  await expect(fetchForecast(place, fakeFetch(body, status))).rejects.toMatchObject({ kind });
});

test('no connection', async () => {
  const fetcher = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
  await expect(fetchForecast(place, fetcher)).rejects.toMatchObject({ kind: 'offline' });
});
