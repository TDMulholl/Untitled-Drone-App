import { strings } from '../strings/en';
import type { Assessment, Settings } from './assess';
import { availableHours, hasAvailableTimes } from './availableTimes';
import { localTime } from './localTime';

export interface FlyingWindow {
  start: string;
  end: string; // the end of the last hour
  level: 'green' | 'yellow';
}

const HOUR_MS = 3600_000;
const WEEK_MS = 7 * 24 * HOUR_MS;
const CLEAR_WEEKDAY_MS = 6 * 24 * HOUR_MS;

function joinHours(hours: Assessment[], level: FlyingWindow['level'], daylightOnly: boolean): FlyingWindow[] {
  const windows: FlyingWindow[] = [];
  for (const hour of hours) {
    if (hour.level !== level || (daylightOnly && !hour.isDaylight)) continue;
    const end = new Date(Date.parse(hour.time) + HOUR_MS).toISOString();
    const last = windows[windows.length - 1];
    if (last && Date.parse(last.end) === Date.parse(hour.time)) last.end = end;
    else windows.push({ start: hour.time, end, level });
  }
  return windows;
}

// Yellow windows are listed only when the first seven days have no green one.
export function findWindows(hours: Assessment[], daylightOnly: boolean): FlyingWindow[] {
  if (hours.length === 0) return [];
  const weekEnd = Date.parse(hours[0].time) + WEEK_MS;
  const inFirstWeek = (window: FlyingWindow) => Date.parse(window.start) < weekEnd;
  const green = joinHours(hours, 'green', daylightOnly);
  if (green.some(inFirstWeek)) return green;
  return [...joinHours(hours, 'yellow', daylightOnly).filter(inFirstWeek), ...green];
}

// Good windows inside the pilot's own times. Null when no times are set.
export function findAvailableWindows(hours: Assessment[], settings: Settings, timezone: string): FlyingWindow[] | null {
  const { availableTimes, daylightOnly } = settings;
  if (!hasAvailableTimes(availableTimes)) return null;
  return joinHours(availableHours(hours, availableTimes, timezone), 'green', daylightOnly);
}

// With "from", a window six days or more later also gets its date, because the weekday alone is unclear.
export function formatWindow(window: FlyingWindow, timezone: string, from?: string): string {
  const start = localTime(window.start, timezone);
  const end = localTime(window.end, timezone);
  const endDay = start.dayKey === end.dayKey ? '' : `${end.weekday} `;
  const isFar = from !== undefined && Date.parse(window.start) - Date.parse(from) >= CLEAR_WEEKDAY_MS;
  const date = isFar ? `${start.day} ${strings.forecast.months[start.month - 1]} ` : '';
  return `${start.weekday} ${date}${start.clock} ${strings.windowTo} ${endDay}${end.clock}`;
}
