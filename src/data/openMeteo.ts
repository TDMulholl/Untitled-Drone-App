import { z } from 'zod';

import { readCondition } from '../core/condition';
import { localTime, trustedTimezone } from '../core/localTime';
import type { AirDifference, Forecast, HourWeather, QuarterWeather, WindAtHeight } from '../core/types';
import { requestJson, SourceError, type Fetcher } from './http';
import { roundCoordinate, type Place } from './placeSearch';

const FORECAST_DAYS = 14;
// One day more is asked for, because rain, gusts and the weather code of the last hour come with the hour after it.
const REQUESTED_DAYS = FORECAST_DAYS + 1;
const LOW_HEIGHTS_M = [10, 80, 120];
const PRESSURE_LEVELS = [1000, 975, 950, 925, 900, 875, 850, 825, 800, 775, 750, 700, 650, 600, 550, 500];
// Pressure levels under this height overlap the low heights or sit underground.
const LOWEST_LEVEL_M = 150;
// The highest flying height. Levels above the first one past it aren't needed.
const HIGHEST_NEEDED_M = 1500;

const hourlyNames = [
  'temperature_2m', 'dew_point_2m', 'precipitation_probability', 'precipitation', 'cloud_cover', 'visibility',
  'wind_gusts_10m', 'weather_code', 'cape',
  ...LOW_HEIGHTS_M.flatMap((height) => [`wind_speed_${height}m`, `wind_direction_${height}m`]),
  ...PRESSURE_LEVELS.flatMap((level) => [
    `wind_speed_${level}hPa`, `wind_direction_${level}hPa`, `geopotential_height_${level}hPa`,
  ]),
];

const answerSchema = z.object({
  elevation: z.number(),
  timezone: z.string(),
  utc_offset_seconds: z.number().optional(),
  hourly: z.object({ time: z.array(z.number()) }).catchall(z.array(z.number().nullable())),
}).refine(({ hourly }) => Object.values(hourly).every((list) => list.length === hourly.time.length));

// The American forecast in steps of 15 minutes, which the hours near now come from as well. Asked for by name, it has no
// values where it ends, so estimates are never taken for a real forecast. See docs/decisions/quarter-hours.md.
const QUARTER_MODEL = 'ncep_hrrr_conus_15min';
const QUARTER_STEPS = 96; // a day, which is longer than it runs
const QUARTER_HEIGHTS_M = [10, 80];
// A box around its area.
const QUARTER_AREA = { south: 21, north: 53, west: -135, east: -60 };
const quarterNames = [
  'temperature_2m', 'dew_point_2m', 'visibility', 'wind_gusts_10m', 'precipitation',
  ...QUARTER_HEIGHTS_M.flatMap((height) => [`wind_speed_${height}m`, `wind_direction_${height}m`]),
];
const quarterSchema = z.object({
  minutely_15: z.object({ time: z.array(z.number()) }).catchall(z.array(z.number().nullable())),
}).refine(({ minutely_15: steps }) => Object.values(steps).every((list) => list.length === steps.time.length));

export function parseQuarters(json: unknown): QuarterWeather[] {
  const answer = quarterSchema.safeParse(json);
  if (!answer.success) throw new SourceError('badData', answer.error.message);
  const { minutely_15: steps } = answer.data;
  const read = (name: string, index: number): number | null => steps[name]?.[index] ?? null;
  return steps.time.map((seconds, index): QuarterWeather => {
    const visibilityM = read('visibility', index);
    const rainMm = read('precipitation', index + 1);
    return {
      // As with the hours, gusts and rain are given for the time that ends at a timestamp.
      time: new Date(seconds * 1000).toISOString(),
      tempC: read('temperature_2m', index),
      dewPointC: read('dew_point_2m', index),
      visibilityKm: visibilityM === null ? null : visibilityM / 1000,
      gust10Ms: read('wind_gusts_10m', index + 1),
      rainMm: rainMm === null ? null : rainMm * 4,
      winds: QUARTER_HEIGHTS_M.flatMap((heightM) => {
        const speedMs = read(`wind_speed_${heightM}m`, index);
        const directionDeg = read(`wind_direction_${heightM}m`, index);
        return speedMs === null || directionDeg === null ? [] : [{ heightM, speedMs, directionDeg }];
      }),
    };
  }).filter(({ tempC, gust10Ms, rainMm, winds }) => tempC !== null && gust10Ms !== null && rainMm !== null && winds.length === QUARTER_HEIGHTS_M.length);
}

export function parseForecast(placeId: string, json: unknown, fetchedAt: string): Forecast {
  const answer = answerSchema.safeParse(json);
  if (!answer.success) throw new SourceError('badData', answer.error.message);
  const { elevation, hourly, utc_offset_seconds: offsetSeconds } = answer.data;
  const timezone = trustedTimezone(answer.data.timezone, offsetSeconds, [fetchedAt, new Date((hourly.time[0] ?? 0) * 1000).toISOString()]);
  const read = (name: string, index: number): number | null => hourly[name]?.[index] ?? null;

  const readWinds = (index: number): WindAtHeight[] => {
    const winds: WindAtHeight[] = [];
    const add = (heightM: number | null, suffix: string) => {
      const speedMs = read(`wind_speed_${suffix}`, index);
      const directionDeg = read(`wind_direction_${suffix}`, index);
      if (heightM !== null && speedMs !== null && directionDeg !== null) winds.push({ heightM, speedMs, directionDeg });
    };
    for (const height of LOW_HEIGHTS_M) add(height, `${height}m`);
    for (const level of PRESSURE_LEVELS) {
      const aboveSeaM = read(`geopotential_height_${level}hPa`, index);
      const aboveGroundM = aboveSeaM === null ? null : aboveSeaM - elevation;
      if (aboveGroundM !== null && aboveGroundM >= LOWEST_LEVEL_M) add(aboveGroundM, `${level}hPa`);
    }
    winds.sort((first, second) => first.heightM - second.heightM);
    const lastNeeded = winds.findIndex((wind) => wind.heightM >= HIGHEST_NEEDED_M);
    return lastNeeded === -1 ? winds : winds.slice(0, lastNeeded + 1);
  };

  // Takes the worse of the start and the end of an hour. Null when both are missing.
  const readEither = (name: string, index: number, pick: (...values: number[]) => number): number | null => {
    const values = [read(name, index), read(name, index + 1)].filter((value) => value !== null);
    return values.length === 0 ? null : pick(...values);
  };

  const readHour = (seconds: number, index: number): HourWeather => {
    const visibilityM = read('visibility', index);
    return {
      // Rain, gusts and the weather code are given for the hour that ends at a timestamp, and the rest for the timestamp itself.
      time: new Date(seconds * 1000).toISOString(),
      tempC: read('temperature_2m', index),
      dewPointC: read('dew_point_2m', index),
      rainChancePct: read('precipitation_probability', index + 1),
      rainMm: read('precipitation', index + 1),
      cloudPct: read('cloud_cover', index),
      visibilityKm: visibilityM === null ? null : visibilityM / 1000,
      gust10Ms: read('wind_gusts_10m', index + 1),
      condition: readCondition({
        code: read('weather_code', index + 1), rainMm: read('precipitation', index + 1),
        capeJkg: readEither('cape', index, Math.max), tempC: readEither('temperature_2m', index, Math.min),
      }),
      winds: readWinds(index),
    };
  };
  const days = new Set<string>();
  const hours = hourly.time.slice(0, -1).map(readHour).filter(({ time }) => {
    days.add(localTime(time, timezone).dayKey);
    return days.size <= FORECAST_DAYS;
  });
  return { placeId, fetchedAt, elevationM: elevation, timezone, hours };
}

// The usual answer mixes models, and two models can differ by several degrees near the ground. So the air above is asked
// for from one model, and only its difference with the ground is used. See docs/decisions/air-temperature.md.
const AIR_MODEL = 'gfs_global';
const AIR_HEIGHTS_M = [80, 120];
const AIR_LEVELS = [975, 950, 925, 900, 850, 800, 750, 700, 650];
const airNames = [
  'temperature_2m', ...AIR_HEIGHTS_M.map((height) => `temperature_${height}m`),
  ...AIR_LEVELS.flatMap((level) => [`temperature_${level}hPa`, `geopotential_height_${level}hPa`]),
];

// The differences for each hour, by its time.
export function parseAir(json: unknown): Map<string, AirDifference[]> {
  const answer = answerSchema.safeParse(json);
  if (!answer.success) throw new SourceError('badData', answer.error.message);
  const { elevation, hourly } = answer.data;
  return new Map(hourly.time.flatMap((seconds, index): [string, AirDifference[]][] => {
    const read = (name: string) => hourly[name]?.[index] ?? null;
    const groundC = read('temperature_2m');
    if (groundC === null) return [];
    const differences: AirDifference[] = [];
    const add = (heightM: number, tempC: number | null) => {
      if (tempC !== null) differences.push({ heightM, differenceC: tempC - groundC });
    };
    for (const height of AIR_HEIGHTS_M) add(height, read(`temperature_${height}m`));
    for (const level of AIR_LEVELS) {
      const aboveSeaM = read(`geopotential_height_${level}hPa`);
      if (aboveSeaM !== null && aboveSeaM - elevation >= LOWEST_LEVEL_M) add(aboveSeaM - elevation, read(`temperature_${level}hPa`));
    }
    differences.sort((first, second) => first.heightM - second.heightM);
    const lastNeeded = differences.findIndex(({ heightM }) => heightM >= HIGHEST_NEEDED_M);
    const needed = lastNeeded === -1 ? differences : differences.slice(0, lastNeeded + 1);
    return needed.length === 0 ? [] : [[new Date(seconds * 1000).toISOString(), needed]];
  }));
}

const ADDRESS = 'https://api.open-meteo.com/v1/forecast';

const commonQuery = ({ latitude, longitude }: Place) => ({
  latitude: String(roundCoordinate(latitude)), longitude: String(roundCoordinate(longitude)), wind_speed_unit: 'ms', timeformat: 'unixtime',
});

// Many places have no 15-minute forecast. The hours are enough without it, so a failure is no problem.
async function fetchQuarters(place: Place, fetcher?: Fetcher): Promise<QuarterWeather[]> {
  const { south, north, west, east } = QUARTER_AREA;
  if (place.latitude < south || place.latitude > north || place.longitude < west || place.longitude > east) return [];
  const query = new URLSearchParams({
    ...commonQuery(place), minutely_15: quarterNames.join(','), forecast_minutely_15: String(QUARTER_STEPS), models: QUARTER_MODEL,
  });
  return requestJson(`${ADDRESS}?${query}`, fetcher).then(parseQuarters).catch(() => []);
}

// Without it, an average is used for the air above, so a failure is no problem.
async function fetchAir(place: Place, fetcher?: Fetcher): Promise<Map<string, AirDifference[]>> {
  const query = new URLSearchParams({
    ...commonQuery(place), hourly: airNames.join(','), forecast_days: String(REQUESTED_DAYS), timezone: 'auto', models: AIR_MODEL,
  });
  return requestJson(`${ADDRESS}?${query}`, fetcher).then(parseAir).catch(() => new Map());
}

export async function fetchForecast(place: Place, fetcher?: Fetcher): Promise<Forecast> {
  const query = new URLSearchParams({
    ...commonQuery(place), hourly: hourlyNames.join(','), forecast_days: String(REQUESTED_DAYS), timezone: 'auto',
  });
  const [json, quarters, air] = await Promise.all([
    requestJson(`${ADDRESS}?${query}`, fetcher), fetchQuarters(place, fetcher), fetchAir(place, fetcher),
  ]);
  const forecast = parseForecast(place.id, json, new Date().toISOString());
  const hours = forecast.hours.map((hour) => ({ ...hour, airDifferences: air.get(hour.time) }));
  return { ...forecast, hours, quarters };
}
