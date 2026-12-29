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
  assessment: Assessment;
  weather: HourWeather;
  isEstimate: boolean;
}

// The result at a time that was picked, which is a full hour or a quarter after one. Without a time, the current hour.
export function momentAt(place: Place, forecast: PlaceForecast, settings: Settings, time: string | null): Moment {
  const { assessments, weather: { hours, quarters }, satellitesAt } = forecast;
  // The list moves on every hour, so a time can be gone.
  const index = Math.max(0, time === null ? 0 : assessments.findLastIndex((assessment) => assessment.time <= time));
  const hour = assessments[index];
  const passed = time === null ? 0 : Math.floor((Date.parse(time) - Date.parse(hour.time)) / QUARTER_MS);
  const quarter = passed > 0 && passed < QUARTERS ? passed : 0;
  if (quarter === 0) return { index, position: index, assessment: hour, weather: hours[index], isEstimate: false };

  const { weather, isEstimate } = quarterWeather(hours, quarters, index, quarter);
  const quarterEnd = new Date(Date.parse(weather.time) + QUARTER_MS).toISOString();
  const assessment = assessHour(weather, {
    kp: hour.measures.kp.value,
    satellites: satellitesAt(weather.time),
    isDaylight: isDaylight(place.latitude, place.longitude, weather.time) && isDaylight(place.latitude, place.longitude, quarterEnd),
  }, settings);
  return { index, position: index + quarter / QUARTERS, assessment, weather, isEstimate };
}

// The time at a position. Null stands for now, which is also any quarter that has started already.
export function timeAt(forecast: PlaceForecast, position: number, now: number): string | null {
  const index = Math.floor(position);
  const start = Date.parse(forecast.assessments[index].time);
  const time = start + Math.round((position - index) * QUARTERS) * QUARTER_MS;
  return position === 0 || (index === 0 && time <= now) ? null : new Date(time).toISOString();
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
