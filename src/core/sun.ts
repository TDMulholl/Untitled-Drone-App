import { getPosition, getTimes } from 'suncalc';

export interface SunTimes {
  dawn: string | null; // start of morning civil twilight
  sunrise: string | null;
  goldenMorningEnd: string | null;
  goldenEveningStart: string | null;
  sunset: string | null;
  dusk: string | null; // end of evening civil twilight
}

const CIVIL_TWILIGHT_DEG = -6;

// Times are null where they don't happen, such as sunrise in the far north in winter.
export function sunTimes(latitude: number, longitude: number, date: string): SunTimes {
  const times = getTimes(new Date(date), latitude, longitude);
  const show = (time: Date | null) => time?.toISOString() ?? null;
  return {
    dawn: show(times.dawn),
    sunrise: show(times.sunrise),
    goldenMorningEnd: show(times.goldenHourEnd),
    goldenEveningStart: show(times.goldenHour),
    sunset: show(times.sunset),
    dusk: show(times.dusk),
  };
}

export function sunHeightDeg(latitude: number, longitude: number, time: string): number {
  return getPosition(new Date(time), latitude, longitude).altitude;
}

export function isDaylight(latitude: number, longitude: number, time: string): boolean {
  return sunHeightDeg(latitude, longitude, time) >= CIVIL_TWILIGHT_DEG;
}

// True when the whole hour is in daylight, so a good window never runs past dusk.
export function isDaylightHour(latitude: number, longitude: number, hourStart: string): boolean {
  const hourEnd = new Date(Date.parse(hourStart) + 3600_000).toISOString();
  return isDaylight(latitude, longitude, hourStart) && isDaylight(latitude, longitude, hourEnd);
}
