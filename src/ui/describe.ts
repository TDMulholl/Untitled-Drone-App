import { isLowerWorse, levelFor, type LimitKey, type LimitValues } from '../core/limits';
import type { Reason, Settings } from '../core/assess';
import { localTime } from '../core/localTime';
import {
  formatDistance, formatHeight, formatRain, formatTemperature, formatWind, type UnitSettings,
} from '../core/units';
import { formatWindow, type FlyingWindow } from '../core/windows';
import type { PlaceForecast } from '../data/forecastService';
import { strings } from '../strings/en';

const HOUR_MS = 3600_000;
const KM_PER_MILE = 1.609344;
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

// The unit a table heading shows. Empty for plain counts.
export function unitName(key: LimitKey, units: UnitSettings): string {
  const labels = strings.settings.unitLabels;
  switch (key) {
    case 'wind':
    case 'gust':
      return labels[units.wind];
    case 'rainChance':
      return '%';
    case 'rainAmount':
      return units.rain === 'mm' ? 'mm/h' : 'in/h';
    case 'visibility':
      return units.distance === 'km' ? 'km' : 'mi';
    case 'tempLow':
    case 'tempHigh':
      return labels[units.temperature];
    case 'kp':
    case 'satellites':
      return '';
  }
}

// A value without its unit, for tables.
export function formatBare(key: LimitKey, value: number, units: UnitSettings): string {
  if (key === 'visibility') {
    const distance = units.distance === 'km' ? value : value / KM_PER_MILE;
    if (distance < 0.05) return '<0.1';
    return distance.toFixed(distance >= 9.95 ? 0 : 1);
  }
  if (key === 'rainAmount' && value === 0) return '0';
  return formatMeasure(key, value, units).replace(/[^\d.,-]+$/, '').trim();
}

// The size of a difference. A temperature difference has no 32 degree offset.
function formatDifference(key: LimitKey, difference: number, units: UnitSettings): string {
  const isTemperature = key === 'tempLow' || key === 'tempHigh';
  if (!isTemperature) return formatMeasure(key, difference, units);
  return `${Math.round(units.temperature === 'c' ? difference : difference * 1.8)}°${units.temperature.toUpperCase()}`;
}

// How far a value is from the limit that decides its colour.
export function describeMargin(key: LimitKey, value: number | null, limit: LimitValues, units: UnitSettings): string {
  const text = strings.margin;
  if (value === null) return strings.levels.none;
  const level = levelFor(key, value, limit);
  const passed = level === 'red' && limit.red !== null ? limit.red : limit.yellow;
  const isRed = level === 'red';
  if (formatMeasure(key, value, units) === formatMeasure(key, passed, units)) return isRed ? text.atLimit : text.atCaution;
  const difference = formatDifference(key, Math.abs(value - passed), units);
  if (isLowerWorse(key)) return (isRed ? text.underLimit : level === 'yellow' ? text.shortOfCaution : text.aboveCaution)(difference);
  return (isRed ? text.overLimit : level === 'yellow' ? text.pastCaution : text.belowCaution)(difference);
}

export const directionName = (bearingDeg: number, names = strings.directions) => names[Math.round(bearingDeg / 45) % 8];

export function describeReason(reason: Reason, units: UnitSettings): string {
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

// Says how long a good hour lasts, or else when the next good time is.
export function describeNext(time: string, forecast: PlaceForecast, { daylightOnly }: Settings): string {
  const { assessments, windows, availableWindows } = forecast;
  const { timezone } = forecast.weather;
  const text = strings.now;
  const index = assessments.findIndex((assessment) => assessment.time === time);
  const hour = assessments[index];
  const isInside = ({ start, end }: FlyingWindow) => start <= time && time < end;
  const goodUntil = (end: string) => {
    const { weekday, clock } = localTime(end, timezone);
    return text.goodUntil(`${weekday} ${clock}`);
  };
  const isGood = hour.level === 'green';
  const current = isGood && (availableWindows ?? windows).find((window) => window.level === 'green' && isInside(window));
  if (current) return goodUntil(current.end);

  const isComing = (window: FlyingWindow) => window.end > time && !(isGood && isInside(window));
  const format = (window: FlyingWindow) => formatWindow(window, timezone, time);
  const describeOther = () => {
    const other = windows.find(isComing);
    if (!other) return isGood ? text.noOtherWindow : text.noWindow;
    return other.level === 'yellow' ? text.nextCareful(format(other)) : text.nextGood(format(other));
  };
  const available = availableWindows?.find(isComing);
  const isNoneAvailable = availableWindows !== null && !available;
  const next = available ? text.nextGood(format(available)) : describeOther();
  if (!isGood) return isNoneAvailable ? `${text.noneInTimes} ${next}` : next;

  // Good weather, but in the dark or outside the pilot's times.
  const following = assessments.slice(index).find(({ level }) => level !== 'green');
  const end = following?.time ?? new Date(Date.parse(assessments[assessments.length - 1].time) + HOUR_MS).toISOString();
  const why = daylightOnly && !hour.isDaylight ? text.dark : isNoneAvailable ? text.noneInTimes : text.outsideTimes;
  return `${goodUntil(end)}\n${why} ${next}`;
}
