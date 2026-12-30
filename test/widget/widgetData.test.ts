import { contrast, readyColors } from '../../src/core/resultColors';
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

test('it shows the place, next window and time of the forecast, without the reason', () => {
  const forecast = makeForecast({ hourCount: 48, ageMinutes: 5, change: (index) => (index === 0 ? { gust10Ms: 20 } : {}) });
  const state = widgetState(forecast, at(10), defaultData);
  expect(state.title).toBe('Poor conditions');
  expect(state.nextWindow).toMatch(/^Next flight window: Sat 13:00/);
  expect(state.shortNext).toMatch(/^Next: Sat 13:00/);
  expect(state.age).toBe('Updated 12:05');
  expect(JSON.stringify(state)).not.toContain('Gusts');
  expect(widgetStates(ottawa, forecast, at(10), defaultData).place).toBe('Ottawa');
});

test('the update time names its day once that day is over', () => {
  const forecast = makeForecast({ hourCount: 48, ageMinutes: 5 });
  const states = widgetStates(ottawa, forecast, at(0), defaultData);
  expect(pickState(states, at(11 * 60).getTime()).age).toBe('Updated 11:55');
  expect(pickState(states, at(13 * 60).getTime()).age).toBe('Updated Sat 11:55');
});

test('a long place name leaves room for the update time', () => {
  const place = { ...ottawa, name: 'Saint-Jean-sur-Richelieu, Quebec, Canada' };
  expect(widgetStates(place, null, at(0), defaultData).place).toBe('Saint-Jean-sur…');
});

test('it has the chosen result colours, with an edge that stands out in light and dark', () => {
  const forecast = makeForecast({ hourCount: 48, ageMinutes: 0 });
  const state = pickState(widgetStates(ottawa, forecast, at(0), { ...defaultData, resultColors: 'ocean' }), at(0).getTime());
  expect(state).toMatchObject({ back: readyColors.ocean.green, text: '#FFFFFF', edge: readyColors.ocean.green });
  expect(contrast(state.darkEdge, '#1B232B')).toBeGreaterThanOrEqual(4.5);
});

test('a tap opens the summary of the widget place', () => {
  expect(widgetStates(ottawa, null, at(0), defaultData).url).toBe(`droneweather:///?place=${encodeURIComponent(ottawa.id)}&summary=1`);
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
