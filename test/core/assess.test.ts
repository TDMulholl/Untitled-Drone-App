import { assessHour, defaultSettings, type Extras, type Settings } from '../../src/core/assess';
import { limitKeys } from '../../src/core/limits';
import { makeHour, mini4Pro, steadyWind } from './helpers';

const goodExtras: Extras = { kp: 2, satellites: 30, isDaylight: true };
const settings = (changes: Partial<Settings> = {}): Settings => ({ ...defaultSettings, ...changes });

test('default settings', () => {
  expect(defaultSettings).toEqual({
    drone: null, style: 'average', purpose: 'general', edits: {}, limitsOff: [], heightM: 122, daylightOnly: true, availableTimes: [],
  });
});

test('an hour with only good measures is green, without a drone picked', () => {
  const result = assessHour(makeHour(), goodExtras, settings());
  expect(result.level).toBe('green');
  expect(result.reasons).toEqual([]);
});

test('gusts over the red limit come first with their value and limit', () => {
  const result = assessHour(makeHour({ gust10Ms: 44 / 3.6, rainChancePct: 30 }), goodExtras, settings());
  expect(result.level).toBe('red');
  expect(result.reasons.map((reason) => reason.key)).toEqual(['gust', 'rainChance']);
  expect(result.reasons[0].value! * 3.6).toBeCloseTo(44);
  expect(result.reasons[0].limit! * 3.6).toBeCloseTo(40);
  expect(result.reasons[1]).toMatchObject({ level: 'yellow', value: 30, limit: 20 });
});

test('a missing measure is never green', () => {
  const result = assessHour(makeHour({ visibilityKm: null }), goodExtras, settings());
  expect(result.level).toBe('yellow');
  expect(result.measures.visibility).toEqual({ value: null, level: 'none' });
  expect(result.reasons).toEqual([{ key: 'visibility', level: 'none', value: null, limit: null }]);
});

test('a missing temperature gives one reason, not two', () => {
  const result = assessHour(makeHour({ tempC: null }), goodExtras, settings());
  expect(result.reasons.map((reason) => reason.key)).toEqual(['tempLow']);
});

test('temperature is judged at the flying height', () => {
  const result = assessHour(makeHour({ tempC: 5.5 }), goodExtras, settings());
  expect(result.measures.tempLow.value).toBeCloseTo(4.707);
  expect(result.level).toBe('yellow');
});

test('Kp 9 alone gives yellow', () => {
  expect(assessHour(makeHour(), { ...goodExtras, kp: 9 }, settings()).level).toBe('yellow');
});

test('strong wind inside the limits stays green, with a drone picked', () => {
  const loose = { wind: { yellow: 50, red: 60 }, gust: { yellow: 50, red: 60 } };
  const hour = makeHour({ gust10Ms: 20, winds: steadyWind(20) });
  expect(assessHour(hour, goodExtras, settings({ drone: mini4Pro, edits: loose })).level).toBe('green');
});

test('a limit that is off never gives a reason, even without data', () => {
  const gusty = makeHour({ gust10Ms: 30, visibilityKm: null });
  const result = assessHour(gusty, goodExtras, settings({ limitsOff: ['gust', 'visibility'] }));
  expect(result.level).toBe('green');
  expect(result.reasons).toEqual([]);
  expect(result.measures.gust).toMatchObject({ level: 'off' });
  expect(result.measures.gust.value).toBeGreaterThan(20);
  expect(result.measures.visibility).toEqual({ value: null, level: 'off' });
});

test('with every limit off the result is never green', () => {
  const result = assessHour(makeHour(), goodExtras, settings({ limitsOff: limitKeys }));
  expect(result.level).toBe('yellow');
  expect(result.reasons).toEqual([]);
});

test('darkness does not change the colour', () => {
  const result = assessHour(makeHour(), { ...goodExtras, isDaylight: false }, settings());
  expect(result.level).toBe('green');
  expect(result.isDaylight).toBe(false);
});
