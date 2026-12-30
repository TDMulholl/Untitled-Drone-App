import type { WindAtHeight } from '../../src/core/types';
import { gustAt, heightsAround, highestGoodHeight, windAt } from '../../src/core/wind';
import { makeHour } from './helpers';

const wind = (heightM: number, speedMs: number, directionDeg = 270): WindAtHeight => ({ heightM, speedMs, directionDeg });

test('wind between two heights is worked out from both', () => {
  const result = windAt([wind(80, 5), wind(120, 7)], 100);
  expect(result?.speedMs).toBeCloseTo(6);
  expect(result?.directionDeg).toBeCloseTo(270);
  expect(result?.heightM).toBe(100);
});

test('directions either side of north average to north', () => {
  const direction = windAt([wind(80, 5, 350), wind(120, 5, 10)], 100)!.directionDeg;
  expect(Math.min(direction, 360 - direction)).toBeCloseTo(0);
  expect(direction).toBeLessThan(360);
});

test('no value above the highest forecast height', () => {
  expect(windAt([wind(10, 3), wind(120, 7)], 121)).toBeNull();
  expect(windAt([], 50)).toBeNull();
});

test('heights under 10 m use the 10 m wind', () => {
  expect(windAt([wind(10, 3), wind(80, 5)], 5)?.speedMs).toBe(3);
});

test('no value below the lowest forecast height when the 10 m wind is missing', () => {
  expect(windAt([wind(80, 5), wind(120, 7)], 50)).toBeNull();
});

test('underground and missing levels leave a value at 122 m on a mountain', () => {
  expect(windAt([wind(10, 3), wind(80, 5), wind(120, 7), wind(310, 9)], 122)?.speedMs).toBeCloseTo(7.02, 1);
});

test.each([
  ['the gust ratio is capped at 2', 4, 10, 6, 12],
  ['never below the forecast gust', 10, 30, 13, 30],
  ['ratio is 1 in very light wind', 0.5, 3, 6, 6],
  ['ratio between 1 and 2 is used as is', 4, 6, 8, 12],
])('gust at height: %s', (_name, windAt10, gust10Ms, windAtHeight, expected) => {
  const hour = makeHour({ gust10Ms, winds: [wind(10, windAt10), wind(100, windAtHeight)] });
  expect(gustAt(hour, 100)).toBeCloseTo(expected);
});

test('gust at height is missing when any part is missing', () => {
  expect(gustAt(makeHour({ gust10Ms: null }), 100)).toBeNull();
  expect(gustAt(makeHour({ winds: [wind(80, 5), wind(120, 5)] }), 100)).toBeNull();
  expect(gustAt(makeHour(), 900)).toBeNull();
});

test('the heights to compare go from high to low, with three above the flying height', () => {
  expect(heightsAround(60)).toEqual([150, 120, 100, 60, 30, 10]);
  expect(heightsAround(122)).toEqual([300, 200, 150, 122, 60, 30, 10]);
  expect(heightsAround(10)).toEqual([100, 60, 30, 10]);
  expect(heightsAround(1500)).toEqual([1500, 1000, 750, 500, 300, 200, 150, 120, 100, 60, 30, 10]);
});

const rising = [wind(10, 2), wind(110, 12), wind(200, 3), wind(1600, 3)];
const isUnder = (limit: number) => (speedMs: number) => speedMs < limit;

test('the highest good height is where the wind first reaches caution', () => {
  // 0.1 m/s more for each metre, so 7 m/s is reached at 60 m.
  expect(highestGoodHeight(rising, isUnder(7.05))).toEqual({ heightM: 60, isTop: false });
});

test('good air above a layer of strong wind does not count', () => {
  expect(highestGoodHeight(rising, isUnder(2.55))).toEqual({ heightM: 15, isTop: false });
});

test('there is no good height when the wind near the ground is too strong already', () => {
  expect(highestGoodHeight(rising, isUnder(1))).toBeNull();
  expect(highestGoodHeight([], isUnder(9))).toBeNull();
});

test('it says when every height with a forecast is good', () => {
  expect(highestGoodHeight(rising, isUnder(20))).toEqual({ heightM: 1500, isTop: true });
  expect(highestGoodHeight([wind(10, 2), wind(120, 3)], isUnder(20))).toEqual({ heightM: 120, isTop: true });
});
