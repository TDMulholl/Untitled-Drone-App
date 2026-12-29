import type { AvailableTime } from './availableTimes';
import {
  levelFor, limitKeys, resolveLimits, type DroneSpec, type Edits, type LimitKey, type Limits, type Purpose, type Style,
} from './limits';
import type { HourWeather, Level } from './types';
import { gustAt, temperatureAt, windAt } from './wind';

export interface Settings {
  drone: DroneSpec | null;
  style: Style;
  purpose: Purpose;
  edits: Edits;
  limitsOff: LimitKey[]; // shown, but never judged
  heightM: number;
  daylightOnly: boolean;
  availableTimes: AvailableTime[]; // empty when any time is fine
}

export const defaultSettings: Settings = {
  drone: null, style: 'average', purpose: 'general', edits: {}, limitsOff: [], heightM: 122, daylightOnly: true, availableTimes: [],
};

export interface Extras {
  kp: number | null;
  satellites: number | null;
  isDaylight: boolean;
}

export interface Reason {
  key: LimitKey;
  level: Level;
  value: number | null;
  limit: number | null;
}

// 'off' means the pilot turned the limit off.
export type MeasureLevel = Level | 'off';
export type Measures = Record<LimitKey, { value: number | null; level: MeasureLevel }>;

export interface Assessment {
  time: string;
  level: 'green' | 'yellow' | 'red';
  reasons: Reason[]; // everything that isn't green, worst first
  measures: Measures;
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

function listReasons(measures: Measures, limits: Limits): Reason[] {
  const reasons: Reason[] = [];
  for (const key of limitKeys) {
    const { value, level } = measures[key];
    // A missing temperature shows once, under the low limit.
    if (level === 'green' || level === 'off' || (level === 'none' && key === 'tempHigh')) continue;
    const limit = level === 'red' ? limits[key].red : level === 'yellow' ? limits[key].yellow : null;
    reasons.push({ key, level, value, limit });
  }
  return reasons.sort((first, second) => severity[second.level] - severity[first.level]);
}

// The one place that decides a result. Every screen and the widget use it.
export function assessHour(hour: HourWeather, extras: Extras, settings: Settings): Assessment {
  const { drone, style, purpose, edits, limitsOff, heightM } = settings;
  const limits = resolveLimits(drone, style, purpose, edits);
  const values = readValues(hour, extras, heightM);
  const measures = Object.fromEntries(
    limitKeys.map((key) => [key, { value: values[key], level: limitsOff.includes(key) ? 'off' : levelFor(key, values[key], limits[key]) }]),
  ) as Measures;
  const reasons = listReasons(measures, limits);
  // With every limit off nothing was judged, so that is never green. Missing data isn't either.
  const worst = reasons[0]?.level ?? (limitsOff.length === limitKeys.length ? 'none' : 'green');
  return { time: hour.time, level: worst === 'none' ? 'yellow' : worst, reasons, measures, isDaylight: extras.isDaylight };
}
