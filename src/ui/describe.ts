import { isLowerWorse, type LimitKey } from '../core/limits';
import type { Reason } from '../core/assess';
import { localTime } from '../core/localTime';
import type { ReturnTrip } from '../core/returnTrip';
import {
  formatDistance, formatHeight, formatRain, formatTemperature, formatWind, type UnitSettings,
} from '../core/units';
import { formatWindow, type FlyingWindow } from '../core/windows';
import { strings } from '../strings/en';

const plainNumber = (value: number) => String(Math.round(value * 10) / 10);

export function formatMeasure(key: LimitKey, value: number, units: UnitSettings): string {
  switch (key) {
    case 'wind':
    case 'gust':
      return formatWind(value, units.wind);
    case 'rainChance':
      return `${Math.round(value)}%`;
    case 'rainAmount':
      return `${formatRain(value, units.rain)}/h`;
    case 'visibility':
      // Whole kilometres above 10 are precise enough.
      return value >= 10 ? formatDistance(Math.round(value) * 1000, units.distance).replace('.0', '')
        : formatDistance(value * 1000, units.distance);
    case 'tempLow':
    case 'tempHigh':
      return formatTemperature(value, units.temperature);
    case 'kp':
    case 'satellites':
      return plainNumber(value);
  }
}

export const directionName = (bearingDeg: number) => strings.returnTrip.directions[Math.round(bearingDeg / 45) % 8];

export function formatSeconds(seconds: number): string {
  const rounded = Math.round(seconds);
  return strings.returnTrip.minutesSeconds(Math.floor(rounded / 60), rounded % 60);
}

// One line about the worst direction.
export function describeReturnTrip(trip: ReturnTrip, distanceM: number, units: UnitSettings): string {
  const text = strings.returnTrip;
  const { worst, directions } = trip;
  const distance = formatDistance(distanceM, units.distance);
  const direction = directionName(worst.bearingDeg);
  if (trip.notEnoughBatteryForHeight) return text.height;
  if (worst.status === 'no') {
    if (directions.every(({ status }) => status === 'no')) {
      return directions.every(({ reason }) => reason === 'battery') ? text.allBattery : text.allWind;
    }
    return worst.reason === 'wind' ? text.someWind(direction) : text.someBattery(distance, direction);
  }
  return text.line(distance, direction, formatSeconds(worst.outSeconds ?? 0), formatSeconds(worst.backSeconds ?? 0));
}

export function describeReason(reason: Reason, trip: ReturnTrip | null, distanceM: number, units: UnitSettings): string {
  if (reason.key === 'returnTrip') {
    if (!trip) return strings.returnTrip.noData;
    const line = describeReturnTrip(trip, distanceM, units);
    return trip.worst.status === 'slow' ? `${strings.returnTrip.slow}. ${line}` : line;
  }
  const name = strings.measures[reason.key];
  if (reason.value === null || reason.limit === null) return strings.reasonNoData(name);
  const value = formatMeasure(reason.key, reason.value, units);
  const limit = formatMeasure(reason.key, reason.limit, units);
  // Rounding can make both look the same.
  if (value === limit) return strings.reasonAtLimit(name, limit);
  if (isLowerWorse(reason.key)) return strings.reasonMinimum(name, value, limit);
  return strings.reasonLimit(name, value, reason.key === 'tempHigh' ? limit : limit.replace(/ ?[^\d.,-].*$/, ''));
}

export const formatHeightText = (heightM: number, units: UnitSettings) => formatHeight(heightM, units.height);

// Says what comes next, from the chosen hour onwards.
export function describeNext(time: string, windows: FlyingWindow[], timezone: string): string {
  const coming = windows.filter((window) => window.end > time);
  const next = coming[0];
  if (!next) return strings.now.noWindow;
  if (next.level === 'yellow') return strings.now.nextCareful(formatWindow(next, timezone));
  if (next.start <= time) {
    const end = localTime(next.end, timezone);
    return strings.now.goodUntil(`${end.weekday} ${end.clock}`);
  }
  return strings.now.nextGood(formatWindow(next, timezone));
}
