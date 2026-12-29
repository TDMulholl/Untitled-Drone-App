import { z } from 'zod';

import { readCondition } from '../core/condition';
import { localTime, trustedTimezone } from '../core/localTime';
import type { Forecast, HourWeather, WindAtHeight } from '../core/types';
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

export async function fetchForecast(place: Place, fetcher?: Fetcher): Promise<Forecast> {
  const query = new URLSearchParams({
    latitude: String(roundCoordinate(place.latitude)),
    longitude: String(roundCoordinate(place.longitude)),
    hourly: hourlyNames.join(','),
    forecast_days: String(REQUESTED_DAYS),
    wind_speed_unit: 'ms',
    timeformat: 'unixtime',
    timezone: 'auto',
  });
  const json = await requestJson(`https://api.open-meteo.com/v1/forecast?${query}`, fetcher);
  return parseForecast(place.id, json, new Date().toISOString());
}
