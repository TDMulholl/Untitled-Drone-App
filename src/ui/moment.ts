import { assessHour, type Assessment, type Settings } from '../core/assess';
import { HIGHEST_QUARTER_WIND_M, QUARTER_MS, QUARTERS, quarterWeather } from '../core/quarters';
import { isDaylight } from '../core/sun';
import type { HourWeather } from '../core/types';
import type { PlaceForecast } from '../data/forecastService';
import type { Place } from '../data/placeSearch';
import type { SheetName } from './MeasureSheet';

export interface Moment {
  index: number; // the hour it is in
  position: number; // in hours from the start of the forecast, such as 5.25
  isNow: boolean;
  assessment: Assessment;
  weather: HourWeather;
  isEstimate: boolean;
}

// The result at a time that was picked, which is a full hour or a quarter after one.
// Without a time, or with one that has passed, the 15 minutes in progress.
export function momentAt(place: Place, forecast: PlaceForecast, settings: Settings, time: string | null): Moment {
  const { assessments, steps, weather: { hours, quarters }, satellitesAt } = forecast;
  const now = steps[0].time;
  const isNow = time === null || time <= now;
  const shown = isNow ? now : time;
  const index = Math.max(0, assessments.findLastIndex((assessment) => assessment.time <= shown));
  const hour = assessments[index];
  const passed = Math.floor((Date.parse(shown) - Date.parse(hour.time)) / QUARTER_MS);
  const quarter = passed > 0 && passed < QUARTERS ? passed : 0;
  if (quarter === 0) return { index, position: index, isNow, assessment: hour, weather: hours[index], isEstimate: false };

  const { weather, isEstimate } = quarterWeather(hours, quarters, index, quarter);
  const quarterEnd = new Date(Date.parse(weather.time) + QUARTER_MS).toISOString();
  const assessment = assessHour(weather, {
    kp: hour.measures.kp.value,
    satellites: satellitesAt(weather.time),
    isDaylight: isDaylight(place.latitude, place.longitude, weather.time) && isDaylight(place.latitude, place.longitude, quarterEnd),
  }, settings);
  return { index, position: index + quarter / QUARTERS, isNow, assessment, weather, isEstimate };
}

// The time at a position. Null stands for now, which is also any time before it.
export function timeAt({ assessments, steps }: PlaceForecast, position: number): string | null {
  const index = Math.floor(position);
  const time = new Date(Date.parse(assessments[index].time) + Math.round((position - index) * QUARTERS) * QUARTER_MS).toISOString();
  return time <= steps[0].time ? null : time;
}

// A time between two hours, for the popups.
export interface QuarterTime {
  clock: string;
  from: string; // the hour it is in
  to: string;
  isEstimate: boolean;
}

// Tells how a value inside an hour came about: one value for the whole hour, an estimate, or null for a real forecast.
export function quarterSource(name: SheetName, isEstimate: boolean, heightM: number): 'wholeHour' | 'estimate' | null {
  switch (name) {
    case 'rainChance':
      return 'wholeHour';
    case 'rainAmount':
    case 'gust':
      return isEstimate ? 'wholeHour' : null;
    case 'cloud':
      return 'estimate';
    case 'wind':
      return isEstimate || heightM > HIGHEST_QUARTER_WIND_M ? 'estimate' : null;
    case 'temperature':
    case 'visibility':
      return isEstimate ? 'estimate' : null;
    case 'kp':
    case 'satellites':
      return null;
  }
}
