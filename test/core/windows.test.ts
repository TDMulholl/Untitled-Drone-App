import type { Assessment } from '../../src/core/assess';
import { availableSteps, hasAvailableTimes } from '../../src/core/availableTimes';
import { findWindows as findAll, formatWindow } from '../../src/core/windows';

const HOUR_MS = 3600_000;
const QUARTER_MS = HOUR_MS / 4;
const start = Date.parse('2027-01-02T13:00:00.000Z');

type Hour = [level: Assessment['level'], isDaylight?: boolean];
const makeSteps = (steps: Hour[], startMs = start): Assessment[] =>
  steps.map(([level, isDaylight = true], index) => ({
    time: new Date(startMs + index * QUARTER_MS).toISOString(), level, isDaylight,
    isTempAtGround: false, condition: 'dry', severe: null, reasons: [], measures: {} as Assessment['measures'],
  }));
// Four equal steps for every hour.
const makeHours = (hours: Hour[], startMs = start) => makeSteps(hours.flatMap((hour) => [hour, hour, hour, hour]), startMs);
const findWindows = (steps: Assessment[], daylightOnly: boolean, shortestMinutes = 30) => findAll(steps, { daylightOnly, shortestMinutes });
const parts = (text: string) => makeSteps([...text].map((letter): Hour => [({ g: 'green', y: 'yellow', r: 'red' } as const)[letter as 'g' | 'y' | 'r']]));
const clocks = (windows: { start: string; end: string }[]) => windows.map((window) => `${window.start.slice(11, 16)}-${window.end.slice(11, 16)}`);

test('a window starts and ends on a quarter', () => {
  expect(clocks(findWindows(parts('rgggrrrr'), true))).toEqual(['13:15-14:00']);
});

test('a flight window shorter than the shortest one is left out', () => {
  expect(clocks(findWindows(parts('grggrggg'), true))).toEqual(['13:30-14:00', '14:15-15:00']);
  expect(clocks(findWindows(parts('grggrggg'), true, 15))).toEqual(['13:00-13:15', '13:30-14:00', '14:15-15:00']);
  expect(clocks(findWindows(parts('grggrggg'), true, 45))).toEqual(['14:15-15:00']);
});

test('without a long enough flight window, short good parts belong to the time with care', () => {
  expect(findWindows(parts('yygyyrrr'), true)).toEqual([{ start: '2027-01-02T13:00:00.000Z', end: '2027-01-02T14:15:00.000Z', level: 'yellow' }]);
});

test('three green hours make one window that ends after the last hour', () => {
  expect(findWindows(makeHours([['green'], ['green'], ['green'], ['red']]), true)).toEqual([
    { start: '2027-01-02T13:00:00.000Z', end: '2027-01-02T16:00:00.000Z', level: 'green' },
  ]);
});

test('night splits windows only when daylight is required', () => {
  const hours = makeHours([['green'], ['green', false], ['green']]);
  expect(findWindows(hours, true)).toHaveLength(2);
  expect(findWindows(hours, false)).toHaveLength(1);
});

test('missing hours split windows', () => {
  const hours = makeHours([['green'], ['green'], ['green']]);
  expect(findWindows([...hours.slice(0, 4), ...hours.slice(8)], true)).toHaveLength(2);
});

test('yellow windows are listed only without a green one in the next seven days', () => {
  expect(findWindows(makeHours([['yellow'], ['red'], ['green']]), true).map((window) => window.level)).toEqual(['green']);
  expect(findWindows(makeHours([['yellow'], ['yellow'], ['red']]), true)).toEqual([
    { start: '2027-01-02T13:00:00.000Z', end: '2027-01-02T15:00:00.000Z', level: 'yellow' },
  ]);
  const lateGreen = [...makeHours([['yellow']]), ...makeHours([['green']], start + 8 * 24 * HOUR_MS)];
  expect(findWindows(lateGreen, true).map((window) => window.level)).toEqual(['yellow', 'green']);
});

const saturdayAfternoon = [{ days: [6], from: 13, to: 15 }];

test('windows can be cut to the times a pilot is free, on the clock of the place', () => {
  // Saturday 8:00 to Sunday 8:00 in Toronto, all green.
  const hours = makeHours(Array.from({ length: 24 }, (): Hour => ['green']));
  const windows = findWindows(availableSteps(hours, saturdayAfternoon, 'America/Toronto'), true);
  expect(windows.map((window) => formatWindow(window, 'America/Toronto'))).toEqual(['Sat 13:00 to 15:00']);
});

test('several times can share a day, and a step must fit completely', () => {
  const hours = makeHours(Array.from({ length: 24 }, (): Hour => ['green']));
  const times = [{ days: [6], from: 9, to: 10 }, { days: [0, 6], from: 20, to: 24 }];
  const toText = (timezone: string) => findWindows(availableSteps(hours, times, timezone), false).map((window) => formatWindow(window, timezone));
  expect(toText('America/Toronto')).toEqual(['Sat 9:00 to 10:00', 'Sat 20:00 to Sun 0:00']);
  // Hours start at half past in Newfoundland, but steps still fit.
  expect(toText('America/St_Johns')).toEqual(['Sat 9:30 to 10:00', 'Sat 20:00 to Sun 0:00']);
});

test('times without a day count as not set', () => {
  expect(hasAvailableTimes([])).toBe(false);
  expect(hasAvailableTimes([{ days: [], from: 9, to: 17 }])).toBe(false);
  expect(hasAvailableTimes(saturdayAfternoon)).toBe(true);
});

test('a window six days or more ahead has its date, because the weekday alone is unclear', () => {
  const window = { start: '2027-01-09T17:00:00.000Z', end: '2027-01-09T19:00:00.000Z', level: 'green' } as const;
  expect(formatWindow(window, 'America/Toronto', '2027-01-02T17:00:00.000Z')).toBe('Sat 9 Jan 12:00 to 14:00');
  expect(formatWindow(window, 'America/Toronto', '2027-01-05T17:00:00.000Z')).toBe('Sat 12:00 to 14:00');
});

test('no hours give no windows', () => {
  expect(findWindows([], true)).toEqual([]);
});

test('windows are shown in the time zone of the place', () => {
  // British Columbia stays on UTC-7 all year from 2026 (time zone data 2026e).
  const vancouver = { start: '2027-01-02T17:00:00.000Z', end: '2027-01-02T21:00:00.000Z', level: 'green' } as const;
  expect(formatWindow(vancouver, 'America/Vancouver')).toBe('Sat 10:00 to 14:00');
  expect(formatWindow(vancouver, 'America/Toronto')).toBe('Sat 12:00 to 16:00');
  expect(formatWindow(vancouver, 'America/St_Johns')).toBe('Sat 13:30 to 17:30');
});

test('a window past midnight names the second day', () => {
  const night = { start: '2027-01-03T03:00:00.000Z', end: '2027-01-03T07:00:00.000Z', level: 'green' } as const;
  expect(formatWindow(night, 'America/Toronto')).toBe('Sat 22:00 to Sun 2:00');
});
