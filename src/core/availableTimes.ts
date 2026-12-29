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

// Keeps the hours that fit completely inside one of the times.
export function availableHours(hours: Assessment[], times: AvailableTime[], timezone: string): Assessment[] {
  return hours.filter(({ time }) => {
    const { weekday, hour, clock } = localTime(time, timezone);
    const day = weekdays.indexOf(weekday);
    // Some places are half an hour off, so their hours start at half past.
    const start = hour + Number(clock.split(':')[1]) / 60;
    return times.some(({ days, from, to }) => days.includes(day) && start >= from && start + 1 <= to);
  });
}
