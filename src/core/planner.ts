import type { Assessment, Settings } from './assess';
import { availableSteps, hasAvailableTimes } from './availableTimes';
import { localTime } from './localTime';
import { joinSteps } from './windows';

// The best of one day at one place. "none" means there is no daylight or no time that suits the pilot, whatever the weather.
export type DayPlan = { level: 'green' | 'yellow'; start: string; minutes: number } | { level: 'red' | 'none' };

const MINUTE_MS = 60_000;

// The longest flight window of each day, by day such as 2027-01-02. A day without one shows the longest time with care.
export function planDays(steps: Assessment[], settings: Settings, timezone: string): Map<string, DayPlan> {
  const { availableTimes, daylightOnly } = settings;
  const inTimes = new Set(hasAvailableTimes(availableTimes) ? availableSteps(steps, availableTimes, timezone) : steps);
  const byDay = new Map<string, Assessment[]>();
  for (const step of steps) {
    const { dayKey } = localTime(step.time, timezone);
    const day = byDay.get(dayKey) ?? [];
    if (inTimes.has(step) && (step.isDaylight || !daylightOnly)) day.push(step);
    byDay.set(dayKey, day);
  }
  return new Map([...byDay].map(([dayKey, usable]): [string, DayPlan] => {
    if (usable.length === 0) return [dayKey, { level: 'none' }];
    for (const level of ['green', 'yellow'] as const) {
      const [longest] = joinSteps(usable, level, settings)
        .map(({ start, end }) => ({ level, start, minutes: (Date.parse(end) - Date.parse(start)) / MINUTE_MS }))
        .sort((first, second) => second.minutes - first.minutes);
      if (longest) return [dayKey, longest];
    }
    return [dayKey, { level: 'red' }];
  }));
}
