import { readCondition } from '../../src/core/condition';

const read = (changes: Partial<Parameters<typeof readCondition>[0]> = {}) =>
  readCondition({ code: 3, capeJkg: 0, rainMm: 0, tempC: 15, ...changes });

test.each([
  [0, 'dry'], [3, 'dry'], [45, 'dry'], [51, 'rain'], [65, 'rain'], [81, 'rain'],
  [56, 'freezingRain'], [57, 'freezingRain'], [66, 'freezingRain'], [67, 'freezingRain'],
  [71, 'snow'], [77, 'snow'], [86, 'snow'], [95, 'thunderstorm'], [99, 'thunderstorm'],
] as const)('weather code %d is %s', (code, condition) => {
  expect(read({ code, rainMm: code >= 51 ? 0.2 : 0 })).toBe(condition);
});

test('unstable air with rain is a thunderstorm, and either one alone is not', () => {
  expect(read({ code: 61, capeJkg: 250, rainMm: 0.5 })).toBe('thunderstorm');
  expect(read({ code: 61, capeJkg: 249, rainMm: 0.5 })).toBe('rain');
  expect(read({ code: 61, capeJkg: 900, rainMm: 0.4 })).toBe('rain');
  expect(read({ code: 1, capeJkg: 3000 })).toBe('dry');
});

test('rain at or below freezing is freezing rain, and snow stays snow', () => {
  expect(read({ code: 61, rainMm: 0.2, tempC: 0 })).toBe('freezingRain');
  expect(read({ code: 61, rainMm: 0.2, tempC: 0.1 })).toBe('rain');
  expect(read({ code: 73, rainMm: 0.2, tempC: -8 })).toBe('snow');
});

test('without a weather code nothing is known', () => {
  expect(read({ code: null })).toBeNull();
});

test('missing air data still leaves the weather code', () => {
  expect(read({ code: 61, capeJkg: null, rainMm: null, tempC: null })).toBe('rain');
});
