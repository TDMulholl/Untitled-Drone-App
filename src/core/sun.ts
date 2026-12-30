import { getPosition, getTimes } from 'suncalc';

import { localTime } from './localTime';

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

// True when the whole hour is in daylight, so a flight window never runs past dusk.
export function isDaylightHour(latitude: number, longitude: number, hourStart: string): boolean {
  const hourEnd = new Date(Date.parse(hourStart) + 3600_000).toISOString();
  return isDaylight(latitude, longitude, hourStart) && isDaylight(latitude, longitude, hourEnd);
}

export interface SunPosition {
  directionDeg: number; // clockwise from north, from 0 to 360
  heightDeg: number; // above the horizon, negative below it
}

export function sunPosition(latitude: number, longitude: number, time: string): SunPosition {
  const { azimuth, altitude } = getPosition(new Date(time), latitude, longitude);
  return { directionDeg: ((azimuth % 360) + 360) % 360, heightDeg: altitude };
}

// How many times longer than an object its shadow is. Null when the sun is down.
export function shadowRatio(heightDeg: number): number | null {
  return heightDeg > 0 ? 1 / Math.tan((heightDeg * Math.PI) / 180) : null;
}

// Every full hour of the local day with the sun above the horizon.
export function sunHours(latitude: number, longitude: number, time: string, timezone: string): (SunPosition & { time: string })[] {
  const { dayKey } = localTime(time, timezone);
  const around = Array.from({ length: 49 }, (_, index) => new Date(Date.parse(time) + (index - 24) * 3600_000).toISOString());
  return around.filter((hour) => localTime(hour, timezone).dayKey === dayKey)
    .map((hour) => ({ time: hour, ...sunPosition(latitude, longitude, hour) }))
    .filter(({ heightDeg }) => heightDeg > 0);
}
