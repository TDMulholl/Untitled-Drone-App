import { generalLimits, type LimitKey } from '../../src/core/limits';
import { defaultData } from '../../src/data/backup';
import { describeMargin, describeNext, describeReason, formatBare, unitName } from '../../src/ui/describe';
import { steadyWind } from '../core/helpers';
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

test('an hour that is not good shows the next flight window', () => {
  expect(nextAt(0, { change: gustyAt(0) })).toBe('Next flight window: Sat 13:00 to 17:00');
});

test('a good hour in the dark says so before the next flight window', () => {
  expect(nextAt(8, { change: gustyAt(11) })).toMatch(/^Good until Sat 23:00\nDark at this hour\. Next flight window: Sun \d:\d\d to 17:00$/);
  // With "Any time" chosen, the dark doesn't matter.
  expect(nextAt(8, { change: gustyAt(11), settings: { daylightOnly: false } })).toBe('Good until Sat 23:00');
});

test('with available times, the next flight window is looked for inside them', () => {
  expect(nextAt(0, { change: gustyAt(0), settings: sunday })).toBe('Next flight window: Sun 10:00 to 12:00');
  expect(nextAt(0, { settings: sunday })).toMatch(/\nOutside your times\. Next flight window: Sun 10:00 to 12:00$/);
  expect(nextAt(22, { settings: sunday })).toBe('Good until Sun 12:00');
});

test('when nothing good is inside the available times, the next other time shows', () => {
  expect(nextAt(0, { change: gustyAt(0, 22, 23), settings: sunday })).toBe('None in your times. Next flight window: Sat 13:00 to 17:00');
});

test('without a flight window all week, the available times are not mentioned as well', () => {
  // Every hour is too gusty for a good result, but fine with care.
  const careful = { change: () => ({ gust10Ms: 30 / 3.6 }), settings: sunday };
  const gusty = { change: (index: number) => ({ gust10Ms: (index < 5 || index > 20 ? 30 : 60) / 3.6 }), settings: sunday };
  expect(nextAt(0, gusty)).toBe('No flight window this week. Next with care: Sat 12:00 to 17:00');
  expect(nextAt(0, careful)).not.toContain('None in your times');
});

test('without any later flight window, a good hour does not claim that there is none now', () => {
  expect(nextAt(8, { hourCount: 10 })).toBe('Good until Sat 22:00\nDark at this hour. No other flight window in this forecast.');
});

test('a storm or freezing rain is a reason without numbers', () => {
  const reason = { key: 'rainAmount', level: 'red', value: null, limit: null } as const;
  expect(describeReason({ ...reason, severe: 'thunderstorm' }, units)).toBe('Thunderstorm in the forecast');
  expect(describeReason({ ...reason, level: 'none', severe: 'unknown' }, units)).toBe('Storms and freezing rain: no data');
});

describe('steps of 15 minutes', () => {
  const at = (minutes: number) => new Date(Date.parse('2027-01-02T17:00:00.000Z') + minutes * 60_000).toISOString();
  const quarter = (minutes: number, gust10Ms: number) => ({
    time: at(minutes), tempC: 15, dewPointC: 5, visibilityKm: 20, gust10Ms, rainMm: 0, winds: steadyWind(2),
  });
  const describeAt = (minutes: number, options: Parameters<typeof makeForecast>[0]) => {
    const settings = { ...defaultData.settings, ...options?.settings };
    const forecast = makeForecast({ hourCount: 48, ...options });
    const { time, level } = forecast.steps.find((step) => step.time === at(minutes))!;
    return describeNext({ time, level }, forecast, settings);
  };

  test('a flight window ends on a quarter', () => {
    expect(describeAt(0, { quarters: [quarter(45, 20)] })).toBe('Good until Sat 12:45');
    expect(describeAt(15, { quarters: [quarter(45, 20)] })).toBe('Good until Sat 12:45');
  });

  test('the next flight window starts on a quarter', () => {
    expect(describeAt(0, { change: gustyAt(0), quarters: [quarter(15, 20), quarter(30, 2), quarter(45, 2)] })).toBe('Next flight window: Sat 12:30 to 17:00');
  });

  test('a flight window that is too short says so and points to a longer one', () => {
    const options = { quarters: [quarter(15, 20)] };
    expect(describeAt(0, options)).toBe('Good only until Sat 12:15. Next flight window: Sat 12:30 to 17:00');
    expect(describeAt(0, { ...options, settings: { shortestMinutes: 15 } })).toBe('Good until Sat 12:15');
  });

  test('a short flight window inside the available times still says that the next one is outside them', () => {
    const settings = { availableTimes: [{ days: [6], from: 12, to: 13 }], shortestMinutes: 60 };
    expect(describeAt(0, { settings, change: gustyAt(1), quarters: [quarter(30, 20)] }))
      .toBe('Good only until Sat 12:30.\nNone in your times. Next flight window: Sat 14:00 to 17:00');
  });

  test('a time after the forecast has moved on counts from now', () => {
    const forecast = makeForecast({ hourCount: 48, now: at(40), quarters: [quarter(45, 20)] });
    expect(describeNext(forecast.steps[0], forecast, defaultData.settings)).toBe('Good only until Sat 12:45. Next flight window: Sat 13:00 to 17:00');
  });
});
