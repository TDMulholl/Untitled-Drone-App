import { strings } from '../strings/en';

export function describeAge(ageMinutes: number): string {
  if (ageMinutes < 1) return strings.age.justNow;
  if (ageMinutes < 60) return strings.age.minutes(ageMinutes);
  const hours = Math.floor(ageMinutes / 60);
  return hours < 48 ? strings.age.hours(hours) : strings.age.days(Math.floor(hours / 24));
}
