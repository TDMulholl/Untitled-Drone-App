import { fogRisk, lensWarning } from '../../src/core/moisture';
import { makeHour, steadyWind } from './helpers';

const damp = { tempC: 10, dewPointC: 8.5, winds: steadyWind(2) };

test('fog is possible in damp, light wind', () => {
  expect(fogRisk(makeHour(damp))).toBe('possible');
});

test('fog is likely when visibility is also under 1 km', () => {
  expect(fogRisk(makeHour({ ...damp, visibilityKm: 0.5 }))).toBe('likely');
});

test('no fog note with more wind, drier air or missing data', () => {
  expect(fogRisk(makeHour({ ...damp, winds: steadyWind(4) }))).toBe('none');
  expect(fogRisk(makeHour({ ...damp, dewPointC: 7 }))).toBe('none');
  expect(fogRisk(makeHour({ ...damp, dewPointC: null }))).toBe('none');
  expect(fogRisk(makeHour({ ...damp, winds: [] }))).toBe('none');
});

test('missing visibility still allows a possible fog note', () => {
  expect(fogRisk(makeHour({ ...damp, visibilityKm: null }))).toBe('possible');
});

test('a cool drone fogs up in humid air', () => {
  expect(lensWarning('car', 28, 20).fogsOutside).toBe(true);
  expect(lensWarning('indoors', 28, 20).fogsOutside).toBe(false);
  expect(lensWarning('indoors', 28, 21).fogsOutside).toBe(true);
  expect(lensWarning('outside', 28, 28).fogsOutside).toBe(false);
});

test('a cold drone fogs up when taken indoors', () => {
  expect(lensWarning('outside', 4, 0).fogsIndoors).toBe(true);
  expect(lensWarning('outside', 5, 0).fogsIndoors).toBe(false);
});
