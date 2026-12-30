import { strings } from '../strings/en';
import type { Assessment, Settings } from './assess';
import { availableSteps, hasAvailableTimes } from './availableTimes';
import { localTime } from './localTime';
import { QUARTER_MS } from './quarters';

export interface FlyingWindow {
  start: string;
  end: string; // the end of the last 15 minutes
  level: 'green' | 'yellow';
}

type WindowSettings = Pick<Settings, 'daylightOnly' | 'shortestMinutes'>;

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const WEEK_MS = 7 * DAY_MS;
const CLEAR_WEEKDAY_MS = 6 * DAY_MS;

// Joins steps of 15 minutes, and leaves out what is shorter than the pilot wants.
export function joinSteps(steps: Assessment[], level: FlyingWindow['level'], { daylightOnly, shortestMinutes }: WindowSettings): FlyingWindow[] {
  const windows: FlyingWindow[] = [];
  for (const step of steps) {
    // Good parts that are too short on their own still count as time with care.
    const isRight = step.level === level || (level === 'yellow' && step.level === 'green');
    if (!isRight || (daylightOnly && !step.isDaylight)) continue;
    const end = new Date(Date.parse(step.time) + QUARTER_MS).toISOString();
    const last = windows[windows.length - 1];
    if (last?.end === step.time) last.end = end;
    else windows.push({ start: step.time, end, level });
  }
  return windows.filter(({ start, end }) => Date.parse(end) - Date.parse(start) >= shortestMinutes * MINUTE_MS);
}

// Yellow windows are listed only when the first seven days have no green one.
export function findWindows(steps: Assessment[], settings: WindowSettings): FlyingWindow[] {
  if (steps.length === 0) return [];
  const weekEnd = Date.parse(steps[0].time) + WEEK_MS;
  const inFirstWeek = (window: FlyingWindow) => Date.parse(window.start) < weekEnd;
  const green = joinSteps(steps, 'green', settings);
  if (green.some(inFirstWeek)) return green;
  return [...joinSteps(steps, 'yellow', settings).filter(inFirstWeek), ...green];
}

// Flight windows inside the pilot's own times. Null when no times are set.
export function findAvailableWindows(steps: Assessment[], settings: Settings, timezone: string): FlyingWindow[] | null {
  const { availableTimes } = settings;
  if (!hasAvailableTimes(availableTimes)) return null;
  return joinSteps(availableSteps(steps, availableTimes, timezone), 'green', settings);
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
