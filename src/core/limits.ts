import type { Level } from './types';

export type LimitKey =
  | 'wind' | 'gust' | 'rainChance' | 'rainAmount' | 'visibility' | 'tempLow' | 'tempHigh' | 'kp' | 'satellites';
export type Origin = 'general' | 'drone' | 'purpose' | 'edited';

export interface LimitValues {
  yellow: number;
  red: number | null; // null when the measure never turns red
}
export interface Limit extends LimitValues {
  origin: Origin;
}
export type Limits = Record<LimitKey, Limit>;
export type Edits = Partial<Record<LimitKey, LimitValues>>;
export type Style = 'cautious' | 'average' | 'confident';
export type Purpose = 'general' | 'photo' | 'mapping' | 'inspection' | 'fpv';

export interface DroneSpec {
  id: string;
  make: string;
  model: string;
  maxWindMs: number;
  minTempC: number;
  maxTempC: number;
  normalSpeedMs: number;
  normalSpeedEstimated?: boolean; // true when the maker publishes only a top speed
  sportSpeedMs: number;
  flightTimeMin: number;
  sourceUrl: string | null;
}

export interface DroneChange {
  key: LimitKey;
  from: Limit;
  to: Limit;
  currentIsLooser: boolean;
}

const general = (yellow: number, red: number | null): Limit => ({ yellow, red, origin: 'general' });

export const generalLimits: Limits = {
  wind: general(20 / 3.6, 35 / 3.6),
  gust: general(28 / 3.6, 40 / 3.6),
  rainChance: general(20, 50),
  rainAmount: general(0.1, 0.2),
  visibility: general(8, 5),
  tempLow: general(5, -5),
  tempHigh: general(35, 40),
  kp: general(4, null),
  satellites: general(12, null),
};

export const limitKeys = Object.keys(generalLimits) as LimitKey[];

const styles: Record<Style, { windShare: number; reserve: number }> = {
  cautious: { windShare: 0.6, reserve: 0.4 },
  average: { windShare: 0.75, reserve: 0.3 },
  confident: { windShare: 0.9, reserve: 0.25 },
};

const YELLOW_SHARE = 0.75;
const GUST_OVER_WIND = 1.2;

export const isLowerWorse = (key: LimitKey) => key === 'visibility' || key === 'tempLow' || key === 'satellites';

export function batteryReserve(style: Style): number {
  return styles[style].reserve;
}

export function droneLimits(drone: DroneSpec, style: Style): Partial<Limits> {
  const windRed = drone.maxWindMs * styles[style].windShare;
  const gustRed = Math.min(windRed * GUST_OVER_WIND, drone.maxWindMs);
  return {
    wind: { yellow: windRed * YELLOW_SHARE, red: windRed, origin: 'drone' },
    gust: { yellow: gustRed * YELLOW_SHARE, red: gustRed, origin: 'drone' },
    tempLow: { yellow: drone.minTempC + 10, red: drone.minTempC, origin: 'drone' },
    tempHigh: { yellow: drone.maxTempC - 5, red: drone.maxTempC, origin: 'drone' },
  };
}

type Change = (limit: Limit) => LimitValues;
const scale = (share: number): Change => ({ yellow, red }) => ({
  yellow: yellow * share,
  red: red === null ? null : red * share,
});
const wetRules: Partial<Record<LimitKey, Change>> = {
  rainChance: ({ yellow, red }) => ({ yellow, red: Math.min(red ?? 30, 30) }),
  visibility: ({ yellow, red }) => ({ yellow: Math.max(yellow, 10), red }),
};

// A purpose can only make limits stricter.
const purposes: Record<Purpose, Partial<Record<LimitKey, Change>>> = {
  general: {},
  photo: { gust: scale(0.8), ...wetRules },
  mapping: { wind: scale(0.8), gust: scale(0.8) },
  inspection: { gust: scale(0.7) },
  fpv: wetRules,
};

export function resolveLimits(drone: DroneSpec | null, style: Style, purpose: Purpose, edits: Edits): Limits {
  const limits: Limits = { ...generalLimits, ...(drone ? droneLimits(drone, style) : {}) };
  for (const key of limitKeys) {
    const change = purposes[purpose][key];
    const edit = edits[key];
    if (change) limits[key] = { ...change(limits[key]), origin: 'purpose' };
    if (edit) limits[key] = { ...edit, origin: 'edited' };
  }
  return limits;
}

// Ignores tiny rounding differences.
const isMore = (first: number, second: number) => first - second > 1e-6;

function isLooser(key: LimitKey, current: LimitValues, next: LimitValues): boolean {
  const compare = (from: number, to: number) => (isLowerWorse(key) ? isMore(to, from) : isMore(from, to));
  const redIsLooser = next.red !== null && (current.red === null || compare(current.red, next.red));
  return redIsLooser || compare(current.yellow, next.yellow);
}

export function reviewDroneChange(current: Limits, next: Limits): DroneChange[] {
  return limitKeys
    .filter((key) => isLooser(key, current[key], next[key]) || isLooser(key, next[key], current[key]))
    .map((key) => ({
      key,
      from: current[key],
      to: next[key],
      currentIsLooser: isLooser(key, current[key], next[key]),
    }));
}

// Ticked limits take the new drone's value. Unticked ones keep the old value as a hand edit.
export function applyDroneChange(current: Limits, ticked: LimitKey[], changed: LimitKey[], edits: Edits): Edits {
  const result = { ...edits };
  for (const key of changed) {
    if (ticked.includes(key)) delete result[key];
    else result[key] = { yellow: current[key].yellow, red: current[key].red };
  }
  return result;
}

export function levelFor(key: LimitKey, value: number | null, limit: LimitValues): Level {
  if (value === null) return 'none';
  if (isLowerWorse(key)) {
    if (limit.red !== null && value < limit.red) return 'red';
    return value < limit.yellow ? 'yellow' : 'green';
  }
  if (limit.red !== null && value > limit.red) return 'red';
  return value >= limit.yellow ? 'yellow' : 'green';
}
