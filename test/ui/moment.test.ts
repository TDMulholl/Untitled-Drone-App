import { defaultData } from '../../src/data/backup';
import { momentAt, timeAt } from '../../src/ui/moment';
import { steadyWind } from '../core/helpers';
import { makeForecast, ottawa } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

const at = (minutes: number) => new Date(Date.parse('2027-01-02T17:00:00.000Z') + minutes * 60_000).toISOString();
const quarters = [{ time: at(30), tempC: 15, dewPointC: 5, visibilityKm: 20, gust10Ms: 20, rainMm: 0, winds: steadyWind(2) }];
const forecast = makeForecast({ now: at(40), quarters });
const moment = (time: string | null) => momentAt(ottawa, forecast, defaultData.settings, time);

test('now is the quarter in progress, with its own weather', () => {
  expect(moment(null)).toMatchObject({ index: 0, position: 0.5, isNow: true, assessment: { time: at(30), level: 'red' } });
});

test('a time that has passed counts as now', () => {
  expect(moment(at(15))).toMatchObject({ position: 0.5, isNow: true });
  expect(moment(at(45))).toMatchObject({ position: 0.75, isNow: false, assessment: { level: 'green' } });
});

test('a position before the quarter in progress is now', () => {
  expect([0, 0.25, 0.5].map((position) => timeAt(forecast, position))).toEqual([null, null, null]);
  expect(timeAt(forecast, 0.75)).toBe(at(45));
  expect(timeAt(forecast, 3)).toBe(at(180));
});
