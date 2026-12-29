import type { Assessment } from '../core/assess';
import { localTime } from '../core/localTime';
import type { HourWeather } from '../core/types';
import type { PlaceForecast } from '../data/forecastService';
import { strings } from '../strings/en';

export interface DayHour {
  assessment: Assessment;
  weather: HourWeather;
  clock: string;
}

export interface Day {
  dayKey: string;
  title: string;
  isLowConfidence: boolean;
  hours: DayHour[];
}

const CONFIDENT_DAYS = 7;

// Splits the forecast into days at the place, whatever the phone's time zone is.
export function groupDays({ assessments, weather }: Pick<PlaceForecast, 'assessments' | 'weather'>): Day[] {
  const days: Day[] = [];
  assessments.forEach((assessment, index) => {
    const { dayKey, weekday, day, month, clock } = localTime(assessment.time, weather.timezone);
    if (days[days.length - 1]?.dayKey !== dayKey) {
      const title = `${weekday} ${day} ${strings.forecast.months[month - 1]}`;
      days.push({ dayKey, title, isLowConfidence: days.length >= CONFIDENT_DAYS, hours: [] });
    }
    days[days.length - 1].hours.push({ assessment, weather: weather.hours[index], clock });
  });
  return days;
}

// Names one hour, counted from the start of the forecast.
export function describeMoment(days: Day[], hourIndex: number, hasAnswer = true): string {
  let left = hourIndex;
  for (const { title, hours } of days) {
    if (left < hours.length) {
      const { clock, assessment } = hours[left];
      const moment = strings.forecast.moment(title, clock);
      return hasAnswer ? strings.forecast.momentWithAnswer(moment, strings.forecast.answers[assessment.level]) : moment;
    }
    left -= hours.length;
  }
  return '';
}
