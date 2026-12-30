import { quarterWeather } from '../../src/core/quarters';
import type { QuarterWeather } from '../../src/core/types';
import { makeHour } from './helpers';

const at = (minutes: number) => new Date(Date.parse('2027-01-02T17:00:00.000Z') + minutes * 60_000).toISOString();
const wind = (speedMs: number, directionDeg = 90) => [{ heightM: 10, speedMs, directionDeg }, { heightM: 120, speedMs: speedMs * 2, directionDeg }];
const hours = [
  makeHour({ time: at(0), tempC: 0, dewPointC: -4, cloudPct: 0, visibilityKm: 20, gust10Ms: 5, rainMm: 1, rainChancePct: 30, winds: wind(2) }),
  makeHour({ time: at(60), tempC: 4, dewPointC: 0, cloudPct: 100, visibilityKm: 10, gust10Ms: 9, rainMm: 0, rainChancePct: 70, winds: wind(6) }),
];

test('a full hour is the forecast itself', () => {
  expect(quarterWeather(hours, undefined, 0, 0)).toEqual({ weather: hours[0], isEstimate: false });
});

test('between two hours, values move evenly from one to the other', () => {
  const { weather, isEstimate } = quarterWeather(hours, undefined, 0, 1);
  expect(isEstimate).toBe(true);
  expect(weather).toMatchObject({ time: at(15), tempC: 1, dewPointC: -3, cloudPct: 25, visibilityKm: 17.5 });
  expect(weather.winds.map(({ heightM, speedMs }) => [heightM, speedMs])).toEqual([[10, 3], [120, 6]].map(([height, speed]) => [height, expect.closeTo(speed)]));
});

test('gusts and rain count for the whole hour, so they stay the same inside it', () => {
  expect(quarterWeather(hours, undefined, 0, 3).weather).toMatchObject({ gust10Ms: 5, rainMm: 1, rainChancePct: 30 });
});

test('wind that turns past north does not swing around through south', () => {
  const turning = [makeHour({ time: at(0), winds: wind(4, 350) }), makeHour({ time: at(60), winds: wind(4, 10) })];
  const { directionDeg } = quarterWeather(turning, undefined, 0, 2).weather.winds[0];
  expect(Math.min(directionDeg, 360 - directionDeg)).toBeCloseTo(0);
});

test('a value missing at either end is missing in between', () => {
  const gap = [hours[0], makeHour({ time: at(60), tempC: null, winds: [] })];
  expect(quarterWeather(gap, undefined, 0, 2).weather).toMatchObject({ tempC: null, winds: [] });
});

test('a real 15-minute forecast replaces the estimate', () => {
  const real: QuarterWeather = {
    time: at(30), tempC: 9, dewPointC: null, visibilityKm: 3, gust10Ms: 12, rainMm: 0, winds: [{ heightM: 10, speedMs: 8, directionDeg: 180 }],
  };
  const { weather, isEstimate } = quarterWeather(hours, [real], 0, 2);
  expect(isEstimate).toBe(false);
  // The dew point is missing there, so it stays an estimate. Chance of rain is only known by the hour.
  expect(weather).toMatchObject({ time: at(30), tempC: 9, dewPointC: -2, visibilityKm: 3, gust10Ms: 12, rainMm: 0, rainChancePct: 30 });
  expect(weather.winds).toEqual([{ heightM: 10, speedMs: 8, directionDeg: 180 }, { heightM: 120, speedMs: expect.closeTo(8), directionDeg: expect.closeTo(90) }]);
});

test('after the last hour there is nothing to move towards', () => {
  expect(quarterWeather(hours, undefined, 1, 2).weather).toMatchObject({ tempC: 4, cloudPct: 100 });
});
