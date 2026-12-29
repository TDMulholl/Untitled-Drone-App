import { generalLimits, type LimitKey } from '../../src/core/limits';
import { defaultData } from '../../src/data/backup';
import { describeMargin, describeNext, describeReason, formatBare, unitName } from '../../src/ui/describe';
import { makeForecast } from './helpers';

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

// The forecast starts on Saturday 2 January 2027 at noon in Ottawa, and it is dark there from 17:00.
const gustyAt = (...hours: number[]) => (index: number) => (hours.includes(index) ? { gust10Ms: 20 } : {});
const nextAt = (index: number, options: Parameters<typeof makeForecast>[0]) => {
  const settings = { ...defaultData.settings, ...options?.settings };
  const forecast = makeForecast({ hourCount: 48, ...options });
  return describeNext(forecast.assessments[index], forecast, settings);
};
const sunday = { availableTimes: [{ days: [0], from: 10, to: 12 }] };

test('a good hour says how long it lasts, and nothing about the next one', () => {
  expect(nextAt(0, { change: gustyAt(2) })).toBe('Good until Sat 14:00');
});

test('an hour that is not good shows the next good time', () => {
  expect(nextAt(0, { change: gustyAt(0) })).toBe('Next good: Sat 13:00 to 17:00');
});

test('a good hour in the dark says so before the next good time', () => {
  expect(nextAt(8, { change: gustyAt(11) })).toMatch(/^Good until Sat 23:00\nDark at this hour\. Next good: Sun \d:00 to 17:00$/);
  // With "Any time" chosen, the dark doesn't matter.
  expect(nextAt(8, { change: gustyAt(11), settings: { daylightOnly: false } })).toBe('Good until Sat 23:00');
});

test('with available times, the next good time is looked for inside them', () => {
  expect(nextAt(0, { change: gustyAt(0), settings: sunday })).toBe('Next good: Sun 10:00 to 12:00');
  expect(nextAt(0, { settings: sunday })).toMatch(/\nOutside your times\. Next good: Sun 10:00 to 12:00$/);
  expect(nextAt(22, { settings: sunday })).toBe('Good until Sun 12:00');
});

test('when nothing good is inside the available times, the next other time shows', () => {
  expect(nextAt(0, { change: gustyAt(0, 22, 23), settings: sunday })).toBe('None in your times. Next good: Sat 13:00 to 17:00');
});

test('without any later good time, a good hour does not claim that there is none now', () => {
  expect(nextAt(8, { hourCount: 10 })).toBe('Good until Sat 22:00\nDark at this hour. No other good time in this forecast.');
});

test('a storm or freezing rain is a reason without numbers', () => {
  const reason = { key: 'rainAmount', level: 'red', value: null, limit: null } as const;
  expect(describeReason({ ...reason, severe: 'thunderstorm' }, units)).toBe('Thunderstorm in the forecast');
  expect(describeReason({ ...reason, level: 'none', severe: 'unknown' }, units)).toBe('Storms and freezing rain: no data');
});

describe('a quarter inside an hour', () => {
  const quarterAt = (level: 'green' | 'red', options: Parameters<typeof makeForecast>[0]) => {
    const forecast = makeForecast({ hourCount: 48, ...options });
    // 12:15, inside the first hour.
    return describeNext({ time: '2027-01-02T17:15:00.000Z', level }, forecast, defaultData.settings);
  };

  test('a good quarter of a good hour lasts as long as the hours do', () => {
    expect(quarterAt('green', { change: gustyAt(2) })).toBe('Good until Sat 14:00');
  });

  test('a bad quarter of a good hour points to the next hour', () => {
    expect(quarterAt('red', { change: gustyAt(2) })).toBe('Next good: Sat 13:00 to 14:00');
    expect(quarterAt('red', { change: gustyAt(1) })).toBe('Next good: Sat 14:00 to 17:00');
  });

  test('a good quarter of a bad hour promises nothing about the rest of it', () => {
    expect(quarterAt('green', { change: gustyAt(0) })).toBe('Next good: Sat 13:00 to 17:00');
  });
});
