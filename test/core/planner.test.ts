import { planDays } from '../../src/core/planner';
import { defaultData } from '../../src/data/backup';
import { makeForecast } from '../ui/helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

const zone = 'America/Toronto';
const base = defaultData.settings;
const caution = { gust10Ms: 30 / 3.6 };
const red = { gust10Ms: 44 / 3.6 };
// Midnight on Saturday 2 January.
const plan = (change: Parameters<typeof makeForecast>[0], settings = {}) => {
  const all = { ...base, ...settings };
  return planDays(makeForecast({ startTime: '2027-01-02T05:00:00.000Z', hourCount: 48, settings: all, ...change }).steps, all, zone);
};

test('each day has its longest good flight window', () => {
  // Good from 8:00 to 10:00 and from 12:00 to 15:00 on Saturday.
  const days = plan({ change: (index) => ([8, 9, 12, 13, 14].includes(index) || index >= 24 ? {} : red) });
  expect(days.get('2027-01-02')).toEqual({ level: 'green', start: '2027-01-02T17:00:00.000Z', minutes: 180 });
  expect(days.get('2027-01-03')?.level).toBe('green');
});

test('a day with only caution shows the longest time with care, and a day over the limit has none', () => {
  const days = plan({ change: (index) => (index >= 24 ? red : index >= 12 && index < 14 ? caution : red) });
  expect(days.get('2027-01-02')).toEqual({ level: 'yellow', start: '2027-01-02T17:00:00.000Z', minutes: 120 });
  expect(days.get('2027-01-03')).toEqual({ level: 'red' });
});

test('a short good time counts as caution when it is part of a longer time with care', () => {
  const days = plan({ change: (index) => (index === 12 ? {} : index === 13 ? caution : red) }, { shortestMinutes: 90 });
  expect(days.get('2027-01-02')).toMatchObject({ level: 'yellow', minutes: 120 });
});

test('only the available times count, and a day without any is not red', () => {
  const days = plan({}, { availableTimes: [{ days: [6], from: 9, to: 11 }] });
  expect(days.get('2027-01-02')).toEqual({ level: 'green', start: '2027-01-02T14:00:00.000Z', minutes: 120 });
  expect(days.get('2027-01-03')).toEqual({ level: 'none' });
});

test('a flight window over midnight stays inside each day', () => {
  const days = plan({}, { daylightOnly: false });
  expect(days.get('2027-01-02')).toMatchObject({ start: '2027-01-02T05:00:00.000Z', minutes: 24 * 60 });
});
