import { defaultData } from '../../src/data/backup';
import { strings } from '../../src/strings/en';
import { noPlaceStates, pickState, widgetState, widgetStates } from '../../src/widget/widgetData';
import { steadyWind } from '../core/helpers';
import { makeForecast, ottawa } from '../ui/helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

const text = strings.widget;
const start = '2027-01-02T17:00:00.000Z'; // Saturday noon in Ottawa
const at = (minutes: number) => new Date(Date.parse(start) + minutes * 60_000);

test('it shows the current hour, and moves on without a new forecast', () => {
  const forecast = makeForecast({ hourCount: 48, ageMinutes: 0, change: (index) => (index === 1 ? { gust10Ms: 20 } : {}) });
  expect(widgetState(forecast, at(10), defaultData).status).toBe('green');
  expect(widgetState(forecast, at(70), defaultData)).toMatchObject({ status: 'red', title: strings.results.red });

  const states = widgetStates(ottawa, forecast, at(0), defaultData);
  expect(pickState(states, at(10).getTime()).status).toBe('green');
  expect(pickState(states, at(70).getTime()).status).toBe('red');
});

test('it shows the place, reason, next window and time of the forecast', () => {
  const forecast = makeForecast({ hourCount: 48, ageMinutes: 5, change: (index) => (index === 0 ? { gust10Ms: 20 } : {}) });
  const state = widgetState(forecast, at(10), defaultData);
  expect(state.reason).toMatch(/^Gusts/);
  expect(state.nextWindow).toMatch(/^Next flight window: Sat 13:00/);
  expect(state.age).toBe('Updated Sat 12:05');
  expect(widgetStates(ottawa, forecast, at(10), defaultData).place).toBe('Ottawa');
});

test('data over 24 hours old is grey, even when nothing has run since', () => {
  const forecast = makeForecast({ hourCount: 72, ageMinutes: 30 });
  const states = widgetStates(ottawa, forecast, at(30), defaultData);
  expect(pickState(states, at(24 * 60 - 1).getTime()).status).toBe('green');
  expect(pickState(states, at(24 * 60 + 1).getTime())).toMatchObject({ status: 'none', title: text.openToUpdate });
});

test('an old or missing forecast is grey from the start', () => {
  const old = makeForecast({ hourCount: 48, ageMinutes: 25 * 60, freshness: 'expired' });
  expect(widgetState(old, at(0), defaultData)).toMatchObject({ status: 'none', title: text.openToUpdate });
  expect(widgetState(null, at(0), defaultData)).toMatchObject({ status: 'none', title: text.openToUpdate });
  expect(pickState(widgetStates(ottawa, null, at(0), defaultData), at(0).getTime()).status).toBe('none');
});

test('without a place it says where to choose one', () => {
  expect(pickState(noPlaceStates, Date.now())).toMatchObject({ status: 'none', title: text.choosePlace });
});

test('it moves on inside an hour too, and does not repeat what stays the same', () => {
  const quarters = [{ time: at(30).toISOString(), tempC: 15, dewPointC: 5, visibilityKm: 20, gust10Ms: 20, rainMm: 0, winds: steadyWind(2) }];
  const forecast = makeForecast({ hourCount: 48, ageMinutes: 0, quarters });
  const states = widgetStates(ottawa, forecast, at(0), defaultData);
  expect([10, 35, 50].map((minutes) => pickState(states, at(minutes).getTime()).status)).toEqual(['green', 'red', 'green']);
  expect(states.hours[0].until).toBe(at(30).getTime());
  expect(states.hours.length).toBeLessThan(24);
});
