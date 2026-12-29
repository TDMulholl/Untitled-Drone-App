import type { WindAtHeight } from '../../src/core/types';
import { gustAt, heightsUpTo, temperatureAt, windAt } from '../../src/core/wind';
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

test('air is 6.5 degrees colder for each 1,000 m', () => {
  expect(temperatureAt(20, 1000)).toBeCloseTo(13.5);
});

test('the heights to compare stop below the flying height, which comes last', () => {
  expect(heightsUpTo(122)).toEqual([10, 30, 60, 122]);
  expect(heightsUpTo(60)).toEqual([10, 30, 60]);
  expect(heightsUpTo(10)).toEqual([10]);
  expect(heightsUpTo(1500)).toEqual([10, 30, 60, 100, 200, 500, 1000, 1500]);
});
