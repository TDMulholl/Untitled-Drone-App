import {
  levelFor, limitKeys, resolveLimits, type DroneSpec, type Edits, type LimitKey, type Limits, type Purpose, type Style,
} from './limits';
import { checkReturnTrip, type ReturnTrip } from './returnTrip';
import type { HourWeather, Level } from './types';
import { gustAt, temperatureAt, windAt } from './wind';

export interface Settings {
  drone: DroneSpec | null;
  style: Style;
  purpose: Purpose;
  edits: Edits;
  heightM: number;
  distanceM: number;
  daylightOnly: boolean;
}

export const defaultSettings: Settings = {
  drone: null, style: 'average', purpose: 'general', edits: {}, heightM: 122, distanceM: 500, daylightOnly: true,
};

export interface Extras {
  kp: number | null;
  satellites: number | null;
  isDaylight: boolean;
}

export interface Reason {
  key: LimitKey | 'returnTrip';
  level: Level;
  value: number | null;
  limit: number | null;
}

export type Measures = Record<LimitKey, { value: number | null; level: Level }>;

export interface Assessment {
  time: string;
  level: 'green' | 'yellow' | 'red';
  reasons: Reason[]; // everything that isn't green, worst first
  measures: Measures;
  returnTrip: ReturnTrip | null;
  isDaylight: boolean;
}

const severity: Record<Level, number> = { green: 0, none: 1, yellow: 2, red: 3 };

function readValues(hour: HourWeather, extras: Extras, heightM: number): Record<LimitKey, number | null> {
  const tempC = hour.tempC === null ? null : temperatureAt(hour.tempC, heightM);
  return {
    wind: windAt(hour.winds, heightM)?.speedMs ?? null,
    gust: gustAt(hour, heightM),
    rainChance: hour.rainChancePct,
    rainAmount: hour.rainMm,
    visibility: hour.visibilityKm,
    tempLow: tempC,
    tempHigh: tempC,
    kp: extras.kp,
    satellites: extras.satellites,
  };
}

function returnTripLevel(trip: ReturnTrip | null): Level {
  if (!trip || trip.worst.status === 'ok') return 'green';
  return trip.directions.every((direction) => direction.status === 'no') ? 'red' : 'yellow';
}

function listReasons(measures: Measures, limits: Limits, trip: ReturnTrip | null): Reason[] {
  const reasons: Reason[] = [];
  for (const key of limitKeys) {
    const { value, level } = measures[key];
    // A missing temperature shows once, under the low limit.
    if (level === 'green' || (level === 'none' && key === 'tempHigh')) continue;
    const limit = level === 'red' ? limits[key].red : level === 'yellow' ? limits[key].yellow : null;
    reasons.push({ key, level, value, limit });
  }
  const tripLevel = returnTripLevel(trip);
  if (tripLevel !== 'green') reasons.push({ key: 'returnTrip', level: tripLevel, value: null, limit: null });
  return reasons.sort((first, second) => severity[second.level] - severity[first.level]);
}

// The one place that decides a result. Every screen and the widget use it.
export function assessHour(hour: HourWeather, extras: Extras, settings: Settings): Assessment {
  const { drone, style, purpose, edits, heightM, distanceM } = settings;
  const limits = resolveLimits(drone, style, purpose, edits);
  const values = readValues(hour, extras, heightM);
  const measures = Object.fromEntries(
    limitKeys.map((key) => [key, { value: values[key], level: levelFor(key, values[key], limits[key]) }]),
  ) as Measures;
  const returnTrip = drone && checkReturnTrip({ drone, style, hour, heightM, distanceM });
  const reasons = listReasons(measures, limits, returnTrip);
  const worst = reasons[0]?.level ?? 'green';
  // Missing data is never green.
  return {
    time: hour.time, level: worst === 'none' ? 'yellow' : worst, reasons, measures, returnTrip, isDaylight: extras.isDaylight,
  };
}
