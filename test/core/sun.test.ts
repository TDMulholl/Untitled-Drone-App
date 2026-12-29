import { isDaylight, isDaylightHour, sunHeightDeg, sunTimes } from '../../src/core/sun';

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
