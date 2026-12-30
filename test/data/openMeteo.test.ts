import { localTime } from '../../src/core/localTime';
import { windAt } from '../../src/core/wind';
import { fetchForecast, parseAir, parseForecast, parseQuarters } from '../../src/data/openMeteo';
import airCalgary from '../fixtures/openMeteo-air-calgary.json';
import calgary from '../fixtures/openMeteo-calgary.json';
import ottawa from '../fixtures/openMeteo-ottawa.json';
import halifax from '../fixtures/openMeteo-quarters-halifax.json';
import { fakeFetch } from './helpers';

const fetchedAt = '2026-12-29T01:00:00.000Z';
const place = { id: 'ottawa', name: 'Ottawa', latitude: 45.42117, longitude: -75.69812 };
const parse = (json: unknown) => parseForecast('place', json, fetchedAt);

test('hours use UTC times and internal units', () => {
  const json = structuredClone(ottawa);
  json.hourly.visibility[0] = 12800;
  const forecast = parse(json);
  expect(forecast).toMatchObject({ placeId: 'place', fetchedAt, elevationM: 68, timezone: 'America/Toronto' });
  expect(forecast.hours).toHaveLength(71);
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

test('rain and gusts go to the hour that they describe', () => {
  // Open-Meteo gives them for the hour that ends at the timestamp. The app's hours start at theirs.
  const json = structuredClone(ottawa);
  for (const name of ['precipitation', 'precipitation_probability', 'wind_gusts_10m'] as const) {
    json.hourly[name] = json.hourly[name].map((_value, index) => (index === 5 ? 9 : 0));
  }
  const { hours } = parse(json);
  expect(hours.findIndex((hour) => hour.rainMm === 9)).toBe(4);
  expect(hours.findIndex((hour) => hour.rainChancePct === 9)).toBe(4);
  expect(hours.findIndex((hour) => hour.gust10Ms === 9)).toBe(4);
  expect(hours[4].tempC).toBe(json.hourly.temperature_2m[4]);
});

test('the kind of weather goes to the hour that its rain falls in', () => {
  const json = structuredClone(ottawa) as unknown as { hourly: Record<string, number[]> };
  const { length } = json.hourly.time;
  const only = (index: number, value: number) => Array.from({ length }, (_unused, position) => (position === index ? value : 0));
  json.hourly.weather_code = only(5, 73);
  json.hourly.cape = only(9, 800);
  json.hourly.precipitation = only(10, 1);
  json.hourly.temperature_2m = Array.from({ length }, () => 12);
  json.hourly.weather_code[10] = 61;
  const { hours } = parse(json);
  expect(hours[4].condition).toBe('snow');
  expect(hours[5].condition).toBe('dry');
  // Unstable air at the start of the hour is enough.
  expect(hours[9].condition).toBe('thunderstorm');
});

test('without weather codes the kind of weather is unknown', () => {
  const json = structuredClone(ottawa) as unknown as { hourly: Record<string, number[]> };
  delete json.hourly.weather_code;
  expect(parse(json).hours[0].condition).toBeNull();
});

test('no more than 14 days are kept, and the last hour has rain and gusts', () => {
  const json = structuredClone(ottawa) as unknown as { hourly: Record<string, number[]> };
  const midnight = Date.parse('2027-03-08T05:00:00Z') / 1000;
  // Fifteen days with a clock change in them.
  for (const name of Object.keys(json.hourly)) json.hourly[name] = Array.from({ length: 359 }, () => 1);
  json.hourly.time = json.hourly.time.map((_time, index) => midnight + index * 3600);
  const { hours } = parse(json);
  expect(new Set(hours.map((hour) => localTime(hour.time, 'America/Toronto').dayKey)).size).toBe(14);
  expect(hours).toHaveLength(14 * 24 - 1);
  expect(hours[hours.length - 1]).toMatchObject({ rainMm: 1, gust10Ms: 1 });
});

test('a phone with old clock rules uses the time difference from the weather service', () => {
  expect(parse({ ...ottawa, utc_offset_seconds: -18_000 }).timezone).toBe('America/Toronto');
  const { timezone } = parse({ ...ottawa, utc_offset_seconds: -14_400 });
  expect(localTime('2026-12-29T16:00:00.000Z', timezone).clock).toBe('12:00');
});

test('the request asks for one day more than 14 and rounds the coordinates', async () => {
  const fetcher = fakeFetch(ottawa);
  await fetchForecast(place, fetcher);
  const url = new URL(fetcher.mock.calls[0][0] as string);
  expect(url.searchParams.get('latitude')).toBe('45.421');
  expect(url.searchParams.get('longitude')).toBe('-75.698');
  expect(url.searchParams.get('forecast_days')).toBe('15');
  expect(url.searchParams.get('wind_speed_unit')).toBe('ms');
  expect(url.searchParams.get('hourly')).toContain('geopotential_height_500hPa');
  expect(url.searchParams.get('hourly')).toMatch(/weather_code,cape/);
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

test('a server that never answers is a timeout, not a lost connection', async () => {
  jest.useFakeTimers();
  const fetcher = jest.fn((_url: string, options?: { signal?: AbortSignal }) => new Promise<Response>((_resolve, reject) => {
    options?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
  }));
  const answer = expect(fetchForecast(place, fetcher)).rejects.toMatchObject({ kind: 'timeout' });
  await jest.advanceTimersByTimeAsync(16_000);
  await answer;
  jest.useRealTimers();
});

test('no connection', async () => {
  const fetcher = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
  await expect(fetchForecast(place, fetcher)).rejects.toMatchObject({ kind: 'offline' });
});

describe('the 15-minute forecast', () => {
  const minutes = halifax.minutely_15;

  test('values belong to the 15 minutes they start, and rain is given for an hour', () => {
    const quarters = parseQuarters(halifax);
    const index = minutes.precipitation.findIndex((value) => value !== null && value > 0) - 1;
    expect(quarters[index]).toMatchObject({
      time: new Date(minutes.time[index] * 1000).toISOString(), tempC: minutes.temperature_2m[index], dewPointC: null,
      // Gusts and rain come with the end of the 15 minutes.
      gust10Ms: minutes.wind_gusts_10m[index + 1], rainMm: (minutes.precipitation[index + 1] as number) * 4,
    });
    expect(quarters[index].winds.map(({ heightM }) => heightM)).toEqual([10, 80]);
  });

  test('times after the end of that forecast are left out', () => {
    // It runs about 16 hours, and the answer has a day.
    expect(minutes.time).toHaveLength(96);
    const quarters = parseQuarters(halifax);
    expect(quarters.length).toBe(64);
    expect(quarters.every(({ gust10Ms, tempC }) => gust10Ms !== null && tempC !== null)).toBe(true);
  });

  const answers = (quarterAnswer: () => Promise<Response>) => jest.fn(async (url: string) =>
    (url.includes('minutely_15') ? quarterAnswer() : fakeFetch(ottawa)(url)));

  test('it comes along with the forecast', async () => {
    const fetcher = answers(() => fakeFetch(halifax)(''));
    expect((await fetchForecast(place, fetcher)).quarters).toHaveLength(64);
    const address = fetcher.mock.calls.map(([url]) => new URL(url)).find(({ searchParams }) => searchParams.has('minutely_15'));
    expect(address?.searchParams.get('latitude')).toBe('45.421');
  });

  test('without it, the hours still come', async () => {
    const forecast = await fetchForecast(place, answers(() => fakeFetch({ error: true, reason: 'No data is available for this location' }, 400)('')));
    expect(forecast.hours.length).toBeGreaterThan(0);
    expect(forecast.quarters).toEqual([]);
  });

  test('places far outside its area are not asked for', async () => {
    const fetcher = answers(() => fakeFetch(halifax)(''));
    expect((await fetchForecast({ ...place, latitude: 62.45, longitude: -114.37 }, fetcher)).quarters).toEqual([]);
    expect(fetcher.mock.calls.some(([url]) => url.includes('minutely_15'))).toBe(false);
  });
});

describe('the air above the ground', () => {
  test('gives differences with the ground of the same model, without levels near or under the ground', () => {
    const air = parseAir(airCalgary);
    const { time, temperature_2m: ground, temperature_80m: above, temperature_850hPa: level, geopotential_height_850hPa: height } = airCalgary.hourly;
    const differences = air.get(new Date(time[8] * 1000).toISOString())!;
    // A cold winter night: the air at 80 m is 7 degrees warmer than at the ground.
    expect(differences[0]).toEqual({ heightM: 80, differenceC: above[8] - ground[8] });
    expect(differences[0].differenceC).toBeGreaterThan(5);
    expect(differences.map(({ heightM }) => heightM)).toEqual([80, 120, height[8] - airCalgary.elevation, expect.any(Number), expect.any(Number), expect.any(Number)]);
    expect(differences[2].differenceC).toBeCloseTo(level[8] - ground[8]);
  });

  const answers = (air: () => Promise<Response>) => jest.fn(async (url: string) =>
    (url.includes('models=gfs_global') ? air() : fakeFetch(calgary)(url)));

  test('is added to the hours with the same time', async () => {
    const shifted = { ...airCalgary, hourly: { ...airCalgary.hourly, time: calgary.hourly.time.slice(0, 24) } };
    const { hours } = await fetchForecast(place, answers(() => fakeFetch(shifted)('')));
    expect(hours[0].airDifferences?.[0].heightM).toBe(80);
    expect(hours[30].airDifferences).toBeUndefined();
  });

  test('the hours still come without it', async () => {
    const { hours } = await fetchForecast(place, answers(() => fakeFetch('', 503)('')));
    expect(hours.length).toBeGreaterThan(0);
    expect(hours[0].airDifferences).toBeUndefined();
  });
});
