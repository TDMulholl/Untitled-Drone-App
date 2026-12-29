import type { DroneSpec } from '../../src/core/limits';
import { checkReturnTrip, groundSpeed, usableSeconds } from '../../src/core/returnTrip';
import { makeHour, mini4Pro, steadyWind } from './helpers';

const drone = (changes: Partial<DroneSpec>): DroneSpec => ({ ...mini4Pro, ...changes });
const EAST = 90;
const WEST = 270;

const check = (speedMs: number, windMs: number, changes: Partial<DroneSpec> = {}, heightM = 122, distanceM = 1000) =>
  checkReturnTrip({
    drone: drone({ normalSpeedMs: speedMs, ...changes }), style: 'average',
    hour: makeHour({ gust10Ms: windMs, winds: [...steadyWind(windMs), { heightM: 2000, speedMs: windMs, directionDeg: WEST }] }),
    heightM, distanceM,
  });

test('1 km downwind in a 9 m/s wind takes 48 s out and 333 s back', () => {
  const east = check(12, 9)!.directions.find((direction) => direction.bearingDeg === EAST)!;
  expect(Math.round(east.outSeconds!)).toBe(48);
  expect(Math.round(east.backSeconds!)).toBe(333);
  expect(east.status).toBe('slow');
  expect(east.reason).toBeNull();
});

test.each([10, 11])('a %d m/s headwind stops a 10 m/s drone, without impossible numbers', (windMs) => {
  const trip = check(10, windMs)!;
  expect(trip.worst).toMatchObject({ status: 'no', reason: 'wind' });
  for (const direction of trip.directions) {
    for (const value of [direction.outSeconds, direction.backSeconds, direction.longestDistanceM]) {
      if (value !== null) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
      }
    }
  }
});

test('headwind uses the gust and tailwind uses the average', () => {
  const wind = { heightM: 122, speedMs: 5, directionDeg: WEST };
  expect(groundSpeed(12, EAST, wind, 7)).toBeCloseTo(17);
  expect(groundSpeed(12, WEST, wind, 7)).toBeCloseTo(5);
  expect(groundSpeed(12, 0, wind, 7)).toBeCloseTo(Math.sqrt(144 - 49));
  expect(groundSpeed(7, 0, wind, 7)).toBeNull();
});

test('usable flying time', () => {
  expect(Math.round(usableSeconds(mini4Pro, 'average', 15, 122))).toBe(1010);
  expect(Math.round(usableSeconds(mini4Pro, 'average', 15, 1500))).toBe(321);
});

test.each([[10.1, 1], [10, 0.9], [5, 0.9], [0, 0.9], [-5, 0.8], [-10, 0.8], [-11, 0.7]])(
  'at %d degrees the battery gives %d of its time', (tempC, factor) => {
    expect(usableSeconds(mini4Pro, 'average', tempC, 0)).toBeCloseTo(34 * 60 * 0.75 * 0.7 * factor);
  });

test('a short flight time cannot reach 1,500 m', () => {
  const trip = check(12, 2, { flightTimeMin: 15 }, 1500)!;
  expect(trip.notEnoughBatteryForHeight).toBe(true);
  expect(trip.directions).toHaveLength(8);
  expect(trip.directions.every((direction) => direction.status === 'no' && direction.reason === 'battery')).toBe(true);
});

test('a distance past the longest one is refused because of the battery', () => {
  const trip = check(12, 0, {}, 122, 6100)!;
  expect(trip.worst).toMatchObject({ status: 'no', reason: 'battery' });
  expect(trip.worst.longestDistanceM).toBeCloseTo(1009.99 * 6, -1);
  expect(check(12, 0, {}, 122, 6000)!.worst.status).toBe('ok');
});

test('the worst of equal results is the slowest way back', () => {
  expect(check(12, 3)!.worst.bearingDeg).toBe(EAST);
});

test('no result when wind, gust or temperature is missing', () => {
  const input = { drone: mini4Pro, style: 'average', heightM: 122, distanceM: 500 } as const;
  expect(checkReturnTrip({ ...input, hour: makeHour({ tempC: null }) })).toBeNull();
  expect(checkReturnTrip({ ...input, hour: makeHour({ gust10Ms: null }) })).toBeNull();
  expect(checkReturnTrip({ ...input, hour: makeHour({ winds: [] }) })).toBeNull();
});
