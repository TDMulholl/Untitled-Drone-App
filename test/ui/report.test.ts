import { limitKeys, resolveLimits } from '../../src/core/limits';
import { defaultData } from '../../src/data/backup';
import type { WeatherAlert } from '../../src/data/alerts';
import { momentAt } from '../../src/ui/moment';
import { makeReport, reportFileName, reportSpan, type ReportData } from '../../src/ui/report';
import { mini4Pro } from '../core/helpers';
import { makeForecast, ottawa } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

const windy = { gust10Ms: 44 / 3.6 };
const alert: WeatherAlert = {
  id: 'a', name: 'yellow warning - snowfall', area: 'Ottawa', text: 'Snow.', issued: null, starts: null, ends: '2027-01-03T01:00:00.000Z', expires: null,
  colour: 'yellow', impact: null, confidence: null,
};

interface Options extends Partial<Omit<ReportData, 'forecast' | 'moment' | 'settings' | 'limits'>> {
  forecast?: Parameters<typeof makeForecast>[0];
  time?: string | null;
}

function data({ forecast: options = {}, time = null, ...rest }: Options = {}): ReportData {
  const settings = { ...defaultData.settings, drone: mini4Pro, ...options.settings };
  const forecast = makeForecast({ ...options, settings });
  const { drone, style, purpose, edits } = settings;
  return {
    kind: 'client', place: ottawa, forecast, moment: momentAt(ottawa, forecast, settings, time), settings, limits: resolveLimits(drone, style, purpose, edits),
    units: defaultData.units, name: '', job: '', notes: '', official: { alerts: [], hasFailed: false, checkedAt: '2027-01-02T16:55:00.000Z' },
    isLowConfidence: false, isColourblind: false, notices: [], now: '2027-01-02T17:05:00.000Z', ...rest,
  };
}
// The words on the page, with one space between the parts.
const read = (options: Options = {}) => makeReport(data(options)).replace(/<head>.*?<\/head>/s, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('a client report covers the whole flight window, with the worst values in it', () => {
  // Saturday from noon on. The last good hour, 14:00, has the strongest wind and some rain.
  const change = (index: number) => (index === 2 ? { rainMm: 0.05, visibilityKm: 12, tempC: 9 } : index === 3 ? windy : {});
  const words = read({ forecast: { change }, name: 'Example Aerial', job: 'Roof survey' });
  expect(words).toContain('Flight conditions Example Aerial');
  expect(words).toContain('Roof survey');
  expect(words).toContain('Ottawa, Ontario Saturday 2 January 2027, 12:00 to 15:00');
  expect(words).toContain('Good conditions Conditions are expected to stay within the limits for this drone.');
  expect(words).toContain('Wind Light, up to 7 km/h');
  expect(words).toContain('Visibility 12 km or more');
  expect(words).toMatch(/Rain Up to 0\.1 mm\/h/);
  expect(words).toContain('Best light 15:');
});

test('a client report of a dry hour says that no rain is expected, and names the next flight window', () => {
  const words = read({ forecast: { hourCount: 30, change: (index) => (index === 1 ? windy : {}) } });
  expect(words).toContain('Rain None expected');
  expect(words).toContain('If plans change Next flight window: Saturday 2 January 2027, 14:00 to 17:00');
});

test('a time outside a flight window shows only that time, with its result and the reason', () => {
  const words = read({ forecast: { change: (index) => (index === 2 ? windy : {}) }, time: '2027-01-02T19:00:00.000Z' });
  expect(words).toContain('Saturday 2 January 2027, 14:00 ');
  expect(words).toContain('Poor conditions Conditions are expected to be over the limits: Gusts');
  expect(words).not.toContain('right now');
  const care = read({ forecast: { change: () => ({ rainChancePct: 30 }) } });
  expect(care).toContain('Fly with care Flying may be possible with extra care: Rain chance 30%, limit 20.');
});

test('a poor result names only what is over a limit', () => {
  const words = read({ forecast: { change: () => ({ ...windy, rainChancePct: 30 }) } });
  expect(words).toMatch(/over the limits: Gusts [^;]*\. What to expect/);
});

test('a report never calls conditions good without saying what was left out', () => {
  expect(read({ forecast: { settings: { limitsOff: ['gust'] } } })).toContain('Not checked: Gusts.');
  const off = read({ forecast: { settings: { limitsOff: limitKeys, severeOn: false } } });
  expect(off).toContain('No limits are set, so nothing was checked.');
  expect(off).not.toContain('Good conditions');
  expect(read({ forecast: { settings: { drone: null } } })).toContain('within general limits for drones');
});

test('a record has every measure with its limits, the settings and the notes', () => {
  const words = read({ kind: 'records', notes: 'Battery 2\nNew propellers', time: '2027-01-02T18:00:00.000Z' });
  for (const part of [
    'Preflight weather record', 'Every measure is within its limit.', 'Coordinates 45.421, -75.691', 'Time Sat 2 Jan 2027, 13:00', 'Flight window 12:00 to 17:00',
    'Drone DJI Mini 4 Pro', 'Flying height 122 m', 'Flying style Average', 'Purpose General flying', 'Wind at 122 m 7 km/h, from the west', 'Lowest temperature',
    'Highest temperature', 'Kp 2', 'Satellites 30', 'Cloud 10%', 'Sunrise 7:', 'Battery 2 New propellers',
  ]) expect(words).toContain(part);
});

test('alerts are named unchanged, and a failed check never looks like no alert', () => {
  expect(read()).toContain('No official alerts for this place on Sat 2 Jan at 11:55.');
  const listed = read({ official: { alerts: [alert], hasFailed: false, checkedAt: '2027-01-02T16:55:00.000Z' } });
  expect(listed).toContain('yellow warning - snowfall Until Sat 2 Jan, 20:00');
  for (const official of [{ alerts: [], hasFailed: true, checkedAt: '2027-01-02T16:55:00.000Z' }, { alerts: [], hasFailed: false, checkedAt: null }]) {
    const words = read({ official });
    expect(words).toContain('The alerts could not be checked');
    expect(words).not.toContain('No official alerts');
  }
  expect(read({ place: { ...ottawa, latitude: 30 } })).toContain('Only places in Canada have alerts in this app.');
});

test('many short notes are joined, so the page stays one page', () => {
  const notes = Array.from({ length: 30 }, (_unused, index) => `Note ${index}`).join('\n');
  expect(read({ kind: 'records', notes })).toContain('Note 0; Note 1; Note 2');
});

test('typed text cannot change the page', () => {
  const page = makeReport(data({ kind: 'records', name: '<b>A & B</b>', job: '"<img src=x>', notes: '<script>1</script>' }));
  expect(page).toContain('&lt;b&gt;A &amp; B&lt;/b&gt;');
  expect(page).not.toMatch(/<img|<script|<b[^>]*>A &/);
});

test('a report without a name, job or notes has no empty lines for them', () => {
  expect(read()).toMatch(/^ ?Flight conditions Ottawa/);
  expect(read({ kind: 'records' })).toContain('Notes');
});

test('every report has its sources, its age and the warning that it is a forecast', () => {
  for (const kind of ['client', 'records'] as const) {
    const words = read({ kind });
    expect(words).toContain('Made on Sat 2 Jan 2027, 12:05');
    expect(words).toContain('Forecast updated Sat 2 Jan 2027, 12:00');
    expect(words).toContain('Open-Meteo.com');
    expect(words).toContain('Data Source: Environment and Climate Change Canada');
    expect(words).toContain('A forecast, not a guarantee.');
  }
  expect(read({ isLowConfidence: true })).toContain('can still change a lot');
});

test('the flight window counts only for a good time', () => {
  const { moment, forecast } = data({ forecast: { change: (index) => (index === 0 ? windy : {}) } });
  expect(reportSpan(moment, forecast)).toBeNull();
});

test('the file name has the kind, the place and the day', () => {
  expect(reportFileName('client', { ...ottawa, name: 'Montréal / Île, Quebec, Canada' }, '2027-01-02T17:00:00.000Z', 'America/Toronto')).toBe('flight-conditions-montreal-ile-2027-01-02.pdf');
  expect(reportFileName('records', { ...ottawa, name: '北京' }, '2027-01-02T17:00:00.000Z', 'America/Toronto')).toBe('preflight-record-2027-01-02.pdf');
});
