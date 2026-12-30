import type { Assessment } from './assess';
import { localTime } from './localTime';

// When a pilot is free to fly, on the clock of the place.
export interface AvailableTime {
  days: number[]; // 0 is Sunday
  from: number; // a whole hour, from 0 to 23
  to: number; // after "from", up to 24
}

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const hasAvailableTimes = (times: AvailableTime[]) => times.some(({ days }) => days.length > 0);

// The times are whole hours, so the 15 minutes from a time inside them fit completely.
export function isAvailable(time: string, times: AvailableTime[], timezone: string): boolean {
  const { weekday, hour } = localTime(time, timezone);
  const day = weekdays.indexOf(weekday);
  return times.some(({ days, from, to }) => days.includes(day) && hour >= from && hour < to);
}

export const availableSteps = (steps: Assessment[], times: AvailableTime[], timezone: string) =>
  steps.filter(({ time }) => isAvailable(time, times, timezone));
