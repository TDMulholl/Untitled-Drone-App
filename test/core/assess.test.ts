import { assessHour, defaultSettings, type Extras, type Settings } from '../../src/core/assess';
import { makeHour, mini4Pro, steadyWind } from './helpers';

const goodExtras: Extras = { kp: 2, satellites: 30, isDaylight: true };
const settings = (changes: Partial<Settings> = {}): Settings => ({ ...defaultSettings, ...changes });

test('default settings', () => {
  expect(defaultSettings).toEqual({
    drone: null, style: 'average', purpose: 'general', edits: {}, heightM: 122, distanceM: 500, daylightOnly: true,
  });
});

test('an hour with only good measures is green, without a drone picked', () => {
  const result = assessHour(makeHour(), goodExtras, settings());
  expect(result.level).toBe('green');
  expect(result.reasons).toEqual([]);
  expect(result.returnTrip).toBeNull();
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

test('some blocked directions give yellow and all eight give red', () => {
  const loose = { wind: { yellow: 50, red: 60 }, gust: { yellow: 50, red: 60 } };
  const windy = (speedMs: number) => makeHour({ gust10Ms: speedMs, winds: steadyWind(speedMs) });
  const some = assessHour(windy(11), goodExtras, settings({ drone: mini4Pro, edits: loose }));
  expect(some.returnTrip!.directions.some((direction) => direction.status === 'no')).toBe(true);
  expect(some.returnTrip!.directions.some((direction) => direction.status !== 'no')).toBe(true);
  expect(some.level).toBe('yellow');
  expect(some.reasons[0]).toMatchObject({ key: 'returnTrip', level: 'yellow' });
  expect(assessHour(windy(20), goodExtras, settings({ drone: mini4Pro, edits: loose })).level).toBe('red');
  expect(assessHour(windy(20), goodExtras, settings({ edits: loose })).level).toBe('green');
});

test('darkness does not change the colour', () => {
  const result = assessHour(makeHour(), { ...goodExtras, isDaylight: false }, settings());
  expect(result.level).toBe('green');
  expect(result.isDaylight).toBe(false);
});
