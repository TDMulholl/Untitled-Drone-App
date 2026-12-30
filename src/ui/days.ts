import type { Assessment } from '../core/assess';
import { localTime } from '../core/localTime';
import { QUARTER_MS, QUARTERS } from '../core/quarters';
import type { HourWeather, Level } from '../core/types';
import type { PlaceForecast } from '../data/forecastService';
import { strings } from '../strings/en';

export interface DayHour {
  assessment: Assessment;
  weather: HourWeather;
  clock: string;
  quarters: Level[]; // the result of each 15 minutes
}

export interface Day {
  dayKey: string;
  title: string;
  isLowConfidence: boolean;
  hours: DayHour[];
}

const CONFIDENT_DAYS = 7;

// Splits the forecast into days at the place, whatever the phone's time zone is.
export function groupDays({ assessments, steps, weather }: Pick<PlaceForecast, 'assessments' | 'steps' | 'weather'>): Day[] {
  const days: Day[] = [];
  const levels = new Map(steps.map(({ time, level }) => [Date.parse(time), level]));
  // The quarters of the hour in progress that have passed take the result of now.
  const now = steps[0]?.level ?? 'none';
  assessments.forEach((assessment, index) => {
    const { dayKey, weekday, day, month, clock } = localTime(assessment.time, weather.timezone);
    if (days[days.length - 1]?.dayKey !== dayKey) {
      const title = `${weekday} ${day} ${strings.forecast.months[month - 1]}`;
      days.push({ dayKey, title, isLowConfidence: days.length >= CONFIDENT_DAYS, hours: [] });
    }
    days[days.length - 1].hours.push({
      assessment, weather: weather.hours[index], clock,
      quarters: Array.from({ length: QUARTERS }, (_unused, quarter) => levels.get(Date.parse(assessment.time) + quarter * QUARTER_MS) ?? now),
    });
  });
  return days;
}

// Finds the day of one hour, counted from the start of the forecast.
export function findHour(days: Day[], hourIndex: number): { dayIndex: number; hour: DayHour } {
  let left = hourIndex;
  for (const [dayIndex, { hours }] of days.entries()) {
    if (left < hours.length) return { dayIndex, hour: hours[left] };
    left -= hours.length;
  }
  const lastHours = days[days.length - 1].hours;
  return { dayIndex: days.length - 1, hour: lastHours[lastHours.length - 1] };
}

// The same time of day on another day, so days are easy to compare. Without that time, the first hour of the day.
export function sameTimeOn(days: Day[], hourIndex: number, targetDay: number): number {
  const { clock } = findHour(days, hourIndex).hour;
  const start = days.slice(0, targetDay).reduce((count, { hours }) => count + hours.length, 0);
  return start + Math.max(0, days[targetDay].hours.findIndex((hour) => hour.clock === clock));
}

// Names one hour, counted from the start of the forecast.
export function describeMoment(days: Day[], hourIndex: number, hasAnswer = true): string {
  const { dayIndex, hour: { clock, assessment } } = findHour(days, hourIndex);
  return describeTime(days[dayIndex].title, clock, hasAnswer ? assessment.level : null);
}

export function describeTime(dayTitle: string, clock: string, level: Assessment['level'] | null): string {
  const moment = strings.forecast.moment(dayTitle, clock);
  return level === null ? moment : strings.forecast.momentWithAnswer(moment, strings.forecast.answers[level]);
}
