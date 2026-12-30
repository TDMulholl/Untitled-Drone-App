import { assessHour, defaultSettings, type Settings } from '../../src/core/assess';
import { assessSteps } from '../../src/core/steps';
import type { HourWeather, QuarterWeather } from '../../src/core/types';
import { makeHour, steadyWind } from './helpers';

// Saturday 2 January 2027 at noon in Ottawa.
const START = Date.parse('2027-01-02T17:00:00.000Z');
const at = (minutes: number) => new Date(START + minutes * 60_000).toISOString();
const place = { latitude: 45.421, longitude: -75.691 };

interface Options {
  change?: (index: number) => Partial<HourWeather>;
  quarters?: QuarterWeather[];
  settings?: Partial<Settings>;
  now?: number; // minutes after noon
  satellites?: number;
  satellitesAt?: (time: string) => number | null;
}

function steps({ change = () => ({}), quarters, settings, now = 0, satellites = 30, satellitesAt = () => 30 }: Options = {}) {
  const allSettings = { ...defaultSettings, ...settings };
  const hours = Array.from({ length: 8 }, (_unused, index) => makeHour({ time: at(index * 60), ...change(index) }));
  const assessments = hours.map((hour) => assessHour(hour, { kp: 2, satellites, isDaylight: true }, allSettings));
  return assessSteps({ hours, quarters, assessments, satellitesAt, now: START + now * 60_000, settings: allSettings, ...place });
}

test('every hour has four steps, from the one in progress onwards', () => {
  expect(steps().map(({ time }) => time).slice(0, 5)).toEqual([at(0), at(15), at(30), at(45), at(60)]);
  expect(steps()).toHaveLength(32);
  expect(steps({ now: 40 })[0].time).toBe(at(30));
});

test('a step gets its own result', () => {
  const quarters: QuarterWeather[] = [{
    time: at(15), tempC: 15, dewPointC: 5, visibilityKm: 20, gust10Ms: 20, rainMm: 0, winds: steadyWind(2),
  }];
  expect(steps({ quarters }).slice(0, 4).map(({ level }) => level)).toEqual(['green', 'red', 'green', 'green']);
});

test('daylight ends inside an hour', () => {
  // Civil twilight ends a few minutes after 17:00 in Ottawa on that day.
  const lit = steps({ now: 240 }).filter(({ isDaylight }) => isDaylight);
  expect(lit[lit.length - 1].time).toBe(at(285));
});

test('satellites are counted between hours only when they are close to a limit', () => {
  const satellitesAt = jest.fn(() => 11);
  steps({ satellitesAt });
  expect(satellitesAt).not.toHaveBeenCalled();
  const near = steps({ satellites: 14, satellitesAt });
  expect(near.slice(0, 3).map(({ level }) => level)).toEqual(['green', 'yellow', 'yellow']);
  satellitesAt.mockClear();
  steps({ satellites: 14, satellitesAt, settings: { limitsOff: ['satellites'] } });
  expect(satellitesAt).not.toHaveBeenCalled();
});
