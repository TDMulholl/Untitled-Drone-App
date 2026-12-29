import { generalLimits, type LimitKey } from '../../src/core/limits';
import { defaultData } from '../../src/data/backup';
import { describeMargin, formatBare, unitName } from '../../src/ui/describe';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

const { units } = defaultData;
const american = { ...units, wind: 'mph', temperature: 'f', distance: 'mi', rain: 'in' } as const;
const margin = (key: LimitKey, value: number | null, chosen: typeof units = units) => describeMargin(key, value, generalLimits[key], chosen);

test.each([
  ['gust', 44 / 3.6, '4 km/h over the limit'],
  ['gust', 30 / 3.6, '2 km/h past caution'],
  ['gust', 20 / 3.6, '8 km/h below caution'],
  ['visibility', 3, '2.0 km under the limit'],
  ['visibility', 7, '1.0 km short of caution'],
  ['visibility', 20, '12 km above caution'],
  ['tempLow', -8, '3°C under the limit'],
  ['tempHigh', 41, '1°C over the limit'],
  ['kp', 6, '2 past caution'],
  ['rainChance', 20, 'Right at caution'],
  ['wind', null, 'No data'],
] as const)('%s of %s is %s', (key, value, expected) => {
  expect(margin(key, value)).toBe(expected);
});

test('a temperature difference in Fahrenheit has no offset', () => {
  expect(margin('tempLow', -10, american)).toBe('9°F under the limit');
});

test('table values have no unit, because the heading shows it', () => {
  expect([formatBare('wind', 10, units), formatBare('rainAmount', 0, units), formatBare('rainAmount', 0.24, units)]).toEqual(['36', '0', '0.2']);
  expect([formatBare('visibility', 24.2, units), formatBare('visibility', 8.14, units), formatBare('visibility', 0.04, units)]).toEqual(['24', '8.1', '<0.1']);
  expect([formatBare('tempLow', -4.6, units), formatBare('rainChance', 52, units)]).toEqual(['-5', '52']);
  expect(['wind', 'rainChance', 'rainAmount', 'visibility', 'tempLow', 'kp'].map((key) => unitName(key as LimitKey, units))).toEqual(['km/h', '%', 'mm/h', 'km', '°C', '']);
});
