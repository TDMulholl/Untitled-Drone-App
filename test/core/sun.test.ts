import { isDaylight, isDaylightHour, shadowRatio, sunHeightDeg, sunHours, sunPosition, sunTimes } from '../../src/core/sun';

const minutesApart = (first: string | null, second: string) => Math.abs(Date.parse(first!) - Date.parse(second)) / 60_000;

test('Ottawa sunrise on 21 December 2026', () => {
  const times = sunTimes(45.421, -75.691, '2026-12-21T17:00:00.000Z');
  expect(minutesApart(times.sunrise, '2026-12-21T12:39:00Z')).toBeLessThanOrEqual(2);
  const order = [times.dawn, times.sunrise, times.goldenMorningEnd, times.goldenEveningStart, times.sunset, times.dusk];
  expect(order).toEqual([...order].sort());
});

test('Inuvik has no sunrise in December', () => {
  const times = sunTimes(68.36, -133.72, '2026-12-21T19:00:00.000Z');
  expect(times.sunrise).toBeNull();
  expect(times.goldenEveningStart).toBeNull();
});

test('every hour in Inuvik in June is daylight', () => {
  for (let hour = 0; hour < 24; hour += 1) {
    expect(isDaylight(68.36, -133.72, new Date(Date.UTC(2027, 5, 21, hour)).toISOString())).toBe(true);
  }
});

test('daylight starts with morning twilight', () => {
  expect(isDaylight(45.421, -75.691, '2026-12-21T12:15:00.000Z')).toBe(true);
  expect(isDaylight(45.421, -75.691, '2026-12-21T11:55:00.000Z')).toBe(false);
});

test('winter noon sun in Ottawa is about 21 degrees high', () => {
  expect(sunHeightDeg(45.421, -75.691, '2026-12-21T17:00:00.000Z')).toBeCloseTo(21.2, 0);
});

test('an hour counts as daylight only when all of it is', () => {
  // Evening twilight in Ottawa ends at about 17:04 on this day.
  expect(isDaylightHour(45.421, -75.691, '2027-01-02T21:00:00.000Z')).toBe(true);
  expect(isDaylight(45.421, -75.691, '2027-01-02T22:00:00.000Z')).toBe(true);
  expect(isDaylightHour(45.421, -75.691, '2027-01-02T22:00:00.000Z')).toBe(false);
});

test('the noon sun in Ottawa is in the south, and the morning sun in the southeast', () => {
  // The sun is due south there at about 12:07 on this day.
  expect(sunPosition(45.421, -75.691, '2027-01-02T17:07:00.000Z').directionDeg).toBeCloseTo(180, 0);
  const morning = sunPosition(45.421, -75.691, '2027-01-02T14:00:00.000Z');
  expect(morning.directionDeg).toBeGreaterThan(125);
  expect(morning.directionDeg).toBeLessThan(145);
  expect(morning.heightDeg).toBeLessThan(15);
});

test('the direction is always from 0 to 360 degrees', () => {
  for (let hour = 0; hour < 24; hour += 1) {
    const { directionDeg } = sunPosition(-33.87, 151.21, new Date(Date.UTC(2027, 0, 2, hour)).toISOString());
    expect(directionDeg).toBeGreaterThanOrEqual(0);
    expect(directionDeg).toBeLessThan(360);
  }
});

test('shadow length follows the height of the sun', () => {
  expect(shadowRatio(45)).toBeCloseTo(1);
  expect(shadowRatio(30)).toBeCloseTo(1.732, 2);
  expect(shadowRatio(90)).toBeCloseTo(0);
  expect(shadowRatio(0)).toBeNull();
  expect(shadowRatio(-3)).toBeNull();
});

test('the sun hours are the hours of the local day with the sun up', () => {
  const list = (time: string) => sunHours(45.421, -75.691, time, 'America/Toronto');
  const hours = list('2027-01-02T17:00:00.000Z').map(({ time }) => time);
  // From 8:00 to 16:00. The sun rises at about 7:42 and sets at about 16:31.
  expect(hours[0]).toBe('2027-01-02T13:00:00.000Z');
  expect(hours[hours.length - 1]).toBe('2027-01-02T21:00:00.000Z');
  expect(hours).toHaveLength(9);
  // Late in the evening it is still the same local day.
  expect(list('2027-01-03T04:00:00.000Z').map(({ time }) => time)).toEqual(hours);
  expect(sunHours(68.36, -133.72, '2026-12-21T19:00:00.000Z', 'America/Inuvik')).toEqual([]);
});
