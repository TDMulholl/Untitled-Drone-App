import { fogRisk } from '../../src/core/fog';
import { makeHour, steadyWind } from './helpers';

const damp = { tempC: 10, dewPointC: 8.5, winds: steadyWind(2) };

test('damp air and light wind alone give no fog note', () => {
  expect(fogRisk(makeHour(damp))).toBe('none');
});

test('fog is likely in damp air, light wind and visibility under 1 km', () => {
  expect(fogRisk(makeHour({ ...damp, visibilityKm: 0.5 }))).toBe('likely');
});

test('no fog note with more wind, drier air or missing data', () => {
  expect(fogRisk(makeHour({ ...damp, visibilityKm: 0.5, winds: steadyWind(4) }))).toBe('none');
  expect(fogRisk(makeHour({ ...damp, visibilityKm: 0.5, dewPointC: 7 }))).toBe('none');
  expect(fogRisk(makeHour({ ...damp, visibilityKm: 0.5, dewPointC: null }))).toBe('none');
  expect(fogRisk(makeHour({ ...damp, visibilityKm: 0.5, winds: [] }))).toBe('none');
});

test('missing visibility gives no fog note', () => {
  expect(fogRisk(makeHour({ ...damp, visibilityKm: null }))).toBe('none');
});
