import { assessHour, type Assessment, type Settings } from './assess';
import { resolveLimits } from './limits';
import { QUARTER_MS, QUARTERS, quarterWeather } from './quarters';
import { isDaylight } from './sun';
import type { HourWeather, QuarterWeather } from './types';

// Counting satellites is slow, and the count changes by only a few in an hour. So a step is counted
// only when an hour next to it is this close to the limit.
const NEAR_LIMIT = 5;

interface StepInput {
  hours: HourWeather[];
  quarters?: QuarterWeather[];
  assessments: Assessment[]; // of the same hours
  satellitesAt: (time: string) => number | null;
  latitude: number;
  longitude: number;
  now: number;
  settings: Settings;
}

// The result for every 15 minutes, from the ones in progress onwards.
export function assessSteps({ hours, quarters, assessments, satellitesAt, latitude, longitude, now, settings }: StepInput): Assessment[] {
  const { drone, style, purpose, edits, limitsOff } = settings;
  const lowestCount = resolveLimits(drone, style, purpose, edits).satellites.yellow + NEAR_LIMIT;
  const countAt = (index: number, time: string) => {
    const count = assessments[index].measures.satellites.value;
    if (count === null || limitsOff.includes('satellites')) return count;
    const following = assessments[index + 1]?.measures.satellites.value ?? count;
    return Math.min(count, following) < lowestCount ? satellitesAt(time) : count;
  };
  const isLit = (time: number) => isDaylight(latitude, longitude, new Date(time).toISOString());

  return assessments.flatMap((hour, index) => {
    const start = Date.parse(hour.time);
    return Array.from({ length: QUARTERS }, (_unused, quarter) => start + quarter * QUARTER_MS).flatMap((time, quarter) => {
      if (time + QUARTER_MS <= now) return [];
      const isDaylightStep = isLit(time) && isLit(time + QUARTER_MS);
      if (quarter === 0) return [{ ...hour, isDaylight: isDaylightStep }];
      const { weather } = quarterWeather(hours, quarters, index, quarter);
      return [assessHour(weather, {
        kp: hour.measures.kp.value, satellites: countAt(index, weather.time), isDaylight: isDaylightStep,
      }, settings)];
    });
  });
}
