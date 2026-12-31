import { isLowerWorse, levelFor, type DroneSpec, type LimitKey, type LimitValues } from '../core/limits';
import type { Assessment, Reason, Settings } from '../core/assess';
import { isAvailable } from '../core/availableTimes';
import { localTime } from '../core/localTime';
import { QUARTER_MS } from '../core/quarters';
import {
  formatDistance, formatHeight, formatRain, formatTemperature, formatWind, type UnitSettings,
} from '../core/units';
import { formatWindow, type FlyingWindow } from '../core/windows';
import type { PlaceForecast } from '../data/forecastService';
import { strings } from '../strings/en';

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

export const directionName = (bearingDeg: number) => strings.directions[Math.round(bearingDeg / 45) % 8];

export function describeReason(reason: Reason, units: UnitSettings): string {
  if (reason.severe) return strings.severe[reason.severe];
  const name = strings.measures[reason.key];
  if (reason.value === null || reason.limit === null) return strings.reasonNoData(name);
  const value = formatMeasure(reason.key, reason.value, units);
  const limit = formatMeasure(reason.key, reason.limit, units);
  // Rounding can make both look the same.
  if (value === limit) return strings.reasonAtLimit(name, limit);
  if (isLowerWorse(reason.key)) return strings.reasonMinimum(name, value, limit);
  return strings.reasonLimit(name, value, reason.key === 'tempHigh' ? limit : limit.replace(/ ?[^\d.,-].*$/, ''));
}

export const droneName = ({ make, model }: DroneSpec) => `${make} ${model}`.trim() || strings.dronePicker.customTitle;

// The highest wind and the temperatures that a drone can handle.
export const describeDrone = ({ maxWindMs, minTempC, maxTempC }: DroneSpec, units: UnitSettings) => strings.now.droneFacts(
  formatWind(maxWindMs, units.wind), formatTemperature(minTempC, units.temperature).replace(/°.*/, ''), formatTemperature(maxTempC, units.temperature),
);

export const formatHeightText = (heightM: number, units: UnitSettings) => formatHeight(heightM, units.height);

export interface NextTime {
  lead: string | null; // what comes before the next flight window
  next: string | null;
  start: string | null; // set when the next flight window is later, so the page can go there
}

type Moment = Pick<Assessment, 'time' | 'level'>;

// Says how long a flight window lasts, or else when the next flight window is. The time is one of the steps of 15 minutes.
export function findNext({ time, level }: Moment, forecast: PlaceForecast, { daylightOnly, availableTimes }: Settings): NextTime {
  const { steps, windows, availableWindows } = forecast;
  const { timezone } = forecast.weather;
  const text = strings.now;
  const index = Math.max(0, steps.findLastIndex((step) => step.time <= time));
  const step = steps[index];
  const isInside = ({ start, end }: FlyingWindow) => start <= time && time < end;
  const nameTime = (end: string) => {
    const { weekday, clock } = localTime(end, timezone);
    return `${weekday} ${clock}`;
  };
  const isGood = step.level === 'green' && level === 'green';
  const current = isGood && (availableWindows ?? windows).find((window) => window.level === 'green' && isInside(window));
  if (current) return { lead: text.goodUntil(nameTime(current.end)), next: null, start: null };

  const isComing = (window: FlyingWindow) => window.end > time && !(isGood && isInside(window));
  const format = (window: FlyingWindow) => formatWindow(window, timezone, time);
  const available = availableWindows?.find(isComing);
  const isNoneAvailable = availableWindows !== null && !available;
  const following = available ?? windows.find(isComing);
  const next = !following ? (isGood ? text.noOtherWindow : text.noWindow)
    : following.level === 'yellow' ? text.nextCareful(format(following)) : text.nextGood(format(following));
  const start = following && following.start > time ? following.start : null;
  // Without a flight window all week, there can't be one in the pilot's times either, so only the first is said.
  const missing = following?.level === 'yellow' ? text.noneThisWeek : isNoneAvailable ? text.noneInTimes : null;
  if (!isGood) return { lead: missing, next, start };

  // Good weather, but too short, in the dark or outside the pilot's times.
  const endOf = (isStillGood: (candidate: Assessment) => boolean) => {
    const stop = steps.slice(index).find((candidate) => !isStillGood(candidate));
    return nameTime(stop?.time ?? new Date(Date.parse(steps[steps.length - 1].time) + QUARTER_MS).toISOString());
  };
  const isUsable = (candidate: Assessment) => candidate.level === 'green' && (candidate.isDaylight || !daylightOnly) &&
    (availableWindows === null || isAvailable(candidate.time, availableTimes, timezone));
  if (isUsable(step)) return { lead: text.goodOnlyUntil(endOf(isUsable)) + (missing ? `\n${missing}` : ''), next, start };
  const isDark = daylightOnly && !step.isDaylight;
  const why = isDark ? text.dark : isNoneAvailable ? null : text.outsideTimes;
  const reasons = [why, isDark && missing === text.noneInTimes ? null : missing].filter((part) => part !== null).join(' ');
  return { lead: `${text.goodUntil(endOf((candidate) => candidate.level === 'green'))}\n${reasons}`, next, start };
}

// The same in one text, for places without room for a button.
export function describeNext(moment: Moment, forecast: PlaceForecast, settings: Settings): string {
  const { lead, next } = findNext(moment, forecast, settings);
  return [lead, next].filter((part) => part !== null).join(' ');
}
