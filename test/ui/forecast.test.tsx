import { fireEvent, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { FlatList, processColor, StyleSheet, Text } from 'react-native';

import ForecastScreen from '../../src/app/(tabs)/forecast';
import type { SavedData } from '../../src/data/backup';
import { usePlaceForecast } from '../../src/data/usePlaceForecast';
import { strings } from '../../src/strings/en';
import { columnWidths } from '../../src/ui/DayTable';
import { groupDays } from '../../src/ui/days';
import { readyColors } from '../../src/core/resultColors';
import { getLevelColors } from '../../src/ui/levelColors';
import { SelectedTimeProvider, useSelectedTime } from '../../src/ui/SelectedTime';
import { makeForecast, ottawa, renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('../../src/data/usePlaceForecast');
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));

const Shown = () => <Text>{`shown ${useSelectedTime(ottawa.id)[0]}`}</Text>;
const bubble = () => within(screen.getByTestId('bar-bubble')).getByText(/./).props.children;
const MIDNIGHT = '2027-01-02T05:00:00.000Z';

async function show(options: Parameters<typeof makeForecast>[0] = {}, saved: Partial<SavedData> = {}) {
  const data = makeForecast({ hourCount: 336, startTime: MIDNIGHT, ...options });
  (usePlaceForecast as jest.Mock).mockReturnValue({ data, loading: false, refresh: jest.fn() });
  await renderWithData(<ForecastScreen />, saved);
  await screen.findByRole('button', { name: 'Change place: Ottawa, Ontario' });
  return data;
}

test('hours are grouped into 14 days of the place, with the last seven at low confidence', () => {
  const days = groupDays(makeForecast({ hourCount: 336, startTime: MIDNIGHT }));
  expect(days).toHaveLength(14);
  expect(days[0]).toMatchObject({ dayKey: '2027-01-02', title: 'Sat 2 Jan', isLowConfidence: false });
  expect(days.every((day) => day.hours.length === 24)).toBe(true);
  expect(days.map((day) => day.isLowConfidence)).toEqual([...Array(7).fill(false), ...Array(7).fill(true)]);
});

test('later days count from today, even late in the evening', () => {
  const days = groupDays(makeForecast({ hourCount: 313, startTime: '2027-01-03T04:00:00.000Z' }));
  expect(days[0].hours).toHaveLength(1);
  expect(days[6].isLowConfidence).toBe(false);
  expect(days[7].isLowConfidence).toBe(true);
});

test('the clock change day has 23 rows', () => {
  const days = groupDays(makeForecast({ hourCount: 47, startTime: '2027-03-14T05:00:00.000Z' }));
  expect(days.map((day) => day.hours.length)).toEqual([23, 24]);
});

// The test phone has text at double size.
const TITLE = 40 * 2;
const ROW = 38 * 2;

const bar = () => screen.getByTestId('time-bar');
const touch = (event: string, x: number, y = 10) => fireEvent(bar(), event, { nativeEvent: { locationX: x, pageX: x, pageY: y, timestamp: 0 } });
// Seven days are in view, so one point is one hour.
const layOut = () => fireEvent(bar(), 'layout', { nativeEvent: { layout: { width: 168, height: 28, x: 0, y: 0 } } });

test('one bar holds all days, and its colours follow the hours', async () => {
  await show({ change: (index) => (index === 1 ? { gust10Ms: 20 } : {}) });
  const { green, red } = getLevelColors();
  const parts = screen.getAllByTestId('bar-day');
  expect(parts).toHaveLength(14);
  // Four colours for each hour. Each day ends on the first one of the next day, so the colours join up.
  expect(parts[0].props.colors).toHaveLength(97);
  expect([0, 4, 8].map((quarter) => parts[0].props.colors[quarter])).toEqual([green, red, green].map(({ back }) => processColor(back)));
});

test('a quick tap on the bar moves the table to that time', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => undefined);
  await show({ change: (index) => (index === 38 ? { gust10Ms: 20 } : {}) });
  expect(screen.getByText('Today, Sat 2 Jan')).toBeTruthy();
  expect(bubble()).toBe('Now');
  await layOut();
  await touch('responderGrant', 38.5);
  // Nothing moves until the finger is lifted.
  expect(bubble()).toBe('Now');
  await touch('responderRelease', 38.5);
  expect(bubble()).toBe('14:00');
  // One day title and 38 rows are above it, and the day title stays in view.
  expect(scroll).toHaveBeenLastCalledWith({ offset: TITLE + 38 * ROW, animated: false });
});

test('dragging the bar moves on from the time it was at', async () => {
  await show();
  await layOut();
  await touch('responderGrant', 38.5);
  await touch('responderRelease', 38.5);
  // The finger lands far away from the mark, and the time only follows how far it moves.
  await touch('responderGrant', 200);
  await touch('responderMove', 203);
  expect(bar().props.accessibilityValue.text).toBe('Sun 3 Jan, 14:00: Yes');
  await touch('responderMove', 210);
  expect(bar().props.accessibilityValue.text).toBe('Mon 4 Jan, 0:00: Yes');
  await touch('responderMove', 190);
  expect(bar().props.accessibilityValue.text).toBe('Sun 3 Jan, 4:00: Yes');
  await touch('responderRelease', 190);
  expect(bar().props.accessibilityValue.text).toBe('Sun 3 Jan, 4:00: Yes');
  await touch('responderGrant', 10);
  await touch('responderMove', 9999);
  expect(bar().props.accessibilityValue.text).toBe('Fri 15 Jan, 23:00: Yes');
});

test('an up or down swipe over the bar is not a tap', async () => {
  await show();
  await layOut();
  await touch('responderGrant', 100, 10);
  await touch('responderMove', 100, 60);
  await touch('responderRelease', 100, 60);
  expect(bar().props.accessibilityValue.text).toBe('Sat 2 Jan, 0:00: Yes');
});

test('the date and the bar are above the table', async () => {
  await show();
  const order = JSON.stringify(screen.toJSON());
  const positions = ['day-selector', 'time-bar', 'table-header'].map((id) => order.indexOf(`"testID":"${id}"`));
  expect(positions[0]).toBeGreaterThan(0);
  expect(positions).toEqual([...positions].sort((first, second) => first - second));
});

test('the arrows move the table by a day, and Now goes back', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => undefined);
  await show();
  expect(screen.queryByRole('button', { name: strings.now.backToNow })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Next day' }));
  expect(within(screen.getByTestId('day-selector')).getByText('Sun 3 Jan')).toBeTruthy();
  expect(scroll).toHaveBeenLastCalledWith({ offset: TITLE + 24 * ROW, animated: false });
  await fireEvent.press(screen.getByRole('button', { name: 'Last day' }));
  expect(bar().props.accessibilityValue.text).toBe('Fri 15 Jan, 0:00: Yes');
  await fireEvent.press(screen.getByRole('button', { name: strings.now.backToNow }));
  expect(bar().props.accessibilityValue.text).toBe('Sat 2 Jan, 0:00: Yes');
  expect(scroll).toHaveBeenLastCalledWith({ offset: 0, animated: false });
  expect(screen.queryByRole('button', { name: strings.now.backToNow })).toBeNull();
});

test('the refresh button updates the forecast', async () => {
  await show();
  await fireEvent.press(screen.getByRole('button', { name: strings.age.refresh }));
  expect((usePlaceForecast as jest.Mock).mock.results.at(-1)!.value.refresh).toHaveBeenCalledTimes(1);
});

test('scrolling the table moves the mark on the bar', async () => {
  await show();
  const list = screen.getByTestId('hour-list');
  await fireEvent(list, 'scrollBeginDrag');
  await fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 0, y: TITLE + 30 * ROW }, contentSize: { width: 900, height: 14000 }, layoutMeasurement: { width: 900, height: 500 } } });
  expect(within(screen.getByTestId('day-selector')).getByText('Sun 3 Jan')).toBeTruthy();
  expect(bubble()).toBe('6:00');
});

test('a screen reader can move the bar by a day', async () => {
  await show();
  await fireEvent(bar(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  expect(bar().props.accessibilityValue).toEqual({ text: 'Sun 3 Jan, 0:00: Yes' });
  await fireEvent(bar(), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  await fireEvent(bar(), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  expect(bar().props.accessibilityValue).toEqual({ text: 'Sat 2 Jan, 0:00: Yes' });
});

test('days have a heading that stays at the top, with a note when confidence is low', async () => {
  await show();
  expect(screen.getByRole('header', { name: 'Sat 2 Jan' })).toBeTruthy();
  const list = screen.getByTestId('hour-list');
  // Only the days drawn so far are listed. The second day starts after a title and 24 hours.
  expect(list.props.stickyHeaderIndices.slice(0, 2)).toEqual([0, 25]);
});

test('the time column follows sideways scrolling', async () => {
  await show();
  const cells = screen.getAllByTestId('time-cell');
  // The heading and each row move with the same value.
  expect(cells.length).toBeGreaterThan(20);
  for (const cell of cells) expect(StyleSheet.flatten(cell.props.style).transform).toEqual([{ translateX: 0 }]);
});

test('columns are in the order of the design', async () => {
  await show();
  const header = screen.getAllByTestId('table-header')[0];
  expect(within(header).getAllByText(/./).map((node) => node.props.children)).toEqual([
    'Time', 'Wind', 'km/h', 'Gusts', 'km/h', 'Temp', '°C', 'Rain', '%', 'Rain', 'mm/h', 'Cloud', '%', 'Visib.', 'km', 'Sats', 'Kp', 'Fly?',
  ]);
});

// The widest digit is about 7.5 points at this text size.
const CHARACTER_WIDTH = 7.5 * 2;
const inUnits = {
  metric: { wind: 'kmh', temperature: 'c', distance: 'km', height: 'm', rain: 'mm' },
  imperial: { wind: 'mph', temperature: 'f', distance: 'mi', height: 'ft', rain: 'in' },
} as const;

test.each(['metric', 'imperial'] as const)('each column has one fixed width that fits its largest value, in %s units', async (system) => {
  const chances = [9, 99, 100];
  await show(
    { hourCount: 24, change: (index) => ({ rainChancePct: chances[index % 3], cloudPct: chances[index % 3], tempC: index % 2 ? -30 : 5 }) },
    { units: inUnits[system] },
  );
  expect(screen.getAllByText('100').length).toBeGreaterThan(0);
  const names = ['wind', 'gust', 'temperature', 'rainChance', 'rainAmount', 'cloud', 'visibility', 'satellites', 'kp', 'answer'];
  for (const name of names) {
    const cells = screen.getAllByTestId(`cell-${name}`);
    expect(cells).toHaveLength(25); // the heading and 24 hours
    const widths = cells.map((cell) => StyleSheet.flatten(cell.props.style).width as number);
    expect(new Set(widths).size).toBe(1);
    const longest = Math.max(...cells.slice(1).map((cell) => String(within(cell).getByText(/./).props.children).length));
    expect(widths[0]).toBeGreaterThanOrEqual(longest * CHARACTER_WIDTH * 0.9);
  }
});

test('columns share the spare room of a wide screen, in whole points', () => {
  const narrow = columnWidths(360, 1, false);
  const wide = columnWidths(1000, 1, false);
  const total = (widths: Record<string, number>) => Object.values(widths).reduce((sum, width) => sum + width, 0);
  expect(wide.wind).toBeGreaterThan(narrow.wind);
  // The time column takes 47.
  expect(total(wide)).toBeLessThanOrEqual(1000 - 47);
  expect(total(wide)).toBeGreaterThan(1000 - 47 - 10);
  expect(Object.values(wide).every(Number.isInteger)).toBe(true);
  // Marks need more room.
  expect(columnWidths(360, 1, true).wind).toBeGreaterThan(narrow.wind);
});

test('values have no unit on screen, and keep it for screen readers', async () => {
  await show();
  expect(screen.queryAllByText(/^\d+ km\/h$/)).toHaveLength(0);
  expect(screen.getAllByLabelText(/Wind \d+ km\/h, Gusts \d+ km\/h/).length).toBeGreaterThan(0);
});

test('marks next to the values show only when switched on', async () => {
  const gusty = { change: () => ({ gust10Ms: 20 }) };
  await show(gusty);
  expect(screen.queryAllByText(/!!/)).toHaveLength(0);
  await screen.unmount();
  await show(gusty, { accessibility: { showMarks: true, colourblind: false } });
  expect(screen.getAllByText(/!!/).length).toBeGreaterThan(0);
});

test('the bar uses the colourblind colours when they are on', async () => {
  await show({}, { accessibility: { showMarks: false, colourblind: true } });
  expect(screen.getAllByTestId('bar-day')[0].props.colors[0]).toEqual(processColor(getLevelColors(readyColors.colourblind).green.back));
});

test('a limit that is off leaves its column plain', async () => {
  await show({ settings: { limitsOff: ['gust'] }, change: () => ({ gust10Ms: 20 }) });
  expect(screen.getAllByText('Yes').length).toBeGreaterThan(0);
});

test('missing values and night hours are marked', async () => {
  await show({ change: () => ({ visibilityKm: null }) });
  expect(screen.getAllByText('?').length).toBeGreaterThan(0);
  expect(screen.getAllByLabelText(/^0:00, night/).length).toBeGreaterThan(0);
  expect(screen.queryByLabelText(/^12:00, night/)).toBeNull();
});

test('an expired forecast shows no colours', async () => {
  await show({ freshness: 'expired', ageMinutes: 1500 });
  expect(screen.getByText(strings.now.expired)).toBeTruthy();
  expect(screen.queryByTestId('time-bar')).toBeNull();
});

test('the place can be changed here, with a search or a saved place', async () => {
  const toronto = { id: 't', name: 'Toronto, Ontario, Canada', latitude: 43.7, longitude: -79.4 };
  await show({}, { places: [ottawa, toronto] });
  await fireEvent.press(screen.getByRole('button', { name: 'Change place: Ottawa, Ontario' }));
  expect(screen.getByLabelText(strings.addPlace.search)).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: 'Toronto, Ontario' }));
  expect(await screen.findByRole('button', { name: 'Change place: Toronto, Ontario' })).toBeTruthy();
  expect(screen.queryByRole('radio')).toBeNull();
});

test('without a place there is a way to add one', async () => {
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: null, loading: false, refresh: jest.fn() });
  await renderWithData(<ForecastScreen />, { places: [], selectedPlaceId: null });
  await fireEvent.press(await screen.findByRole('button', { name: strings.now.addPlace }));
  expect(router.push).toHaveBeenCalledWith('/add-place');
});

test('the rain column says when it is snow, ice or a storm', async () => {
  await show({ change: (index) => ({ condition: (['snow', 'freezingRain', 'thunderstorm', 'rain'] as const)[index] ?? 'dry', rainMm: index < 4 ? 0.1 : 0 }) });
  const rain = screen.getAllByTestId('cell-rainAmount').slice(1, 6).map((cell) => within(cell).getAllByText(/./).map((node) => node.props.children));
  expect(rain).toEqual([['0.1', 'Snow'], ['0.1', 'Ice'], ['0.1', 'Storm'], ['0.1'], ['0']]);
  expect(StyleSheet.flatten(screen.getAllByTestId('cell-rainAmount')[2].props.style).backgroundColor).toBe(getLevelColors().red.back);
  expect(screen.getByLabelText(/^1:00.*Freezing rain 0.1 mm\/h, Unsafe/)).toBeTruthy();
});

test('the bar has the time in a bubble, in full hours', async () => {
  await show();
  expect(bubble()).toBe('Now');
  await fireEvent.press(screen.getByLabelText('Next day'));
  expect(bubble()).toBe('0:00');
});

test('a tap marks an hour, and a button opens it on Preflight', async () => {
  const forecast = makeForecast({ hourCount: 336, startTime: MIDNIGHT });
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: forecast, loading: false, refresh: jest.fn() });
  await renderWithData(
    <SelectedTimeProvider>
      <ForecastScreen />
      <Shown />
    </SelectedTimeProvider>,
  );
  const row = await screen.findByLabelText(/^3:00, night/);
  expect(screen.queryByTestId('open-hour')).toBeNull();
  await fireEvent.press(row);
  expect(screen.getByLabelText(/^3:00, night/).props.accessibilityState).toEqual({ selected: true });
  expect(within(screen.getByTestId('open-hour')).getByText('Sat 2 Jan, 3:00')).toBeTruthy();
  // The page stays until the button is used.
  expect(router.navigate).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(strings.forecast.openHour));
  expect(router.navigate).toHaveBeenCalledWith('/');
  expect(screen.getByText('shown 2027-01-02T08:00:00.000Z')).toBeTruthy();
  expect(screen.queryByTestId('open-hour')).toBeNull();
});

test('a second tap takes the mark off', async () => {
  await show();
  await fireEvent.press(screen.getByLabelText(/^3:00, night/));
  await fireEvent.press(screen.getByLabelText(/^3:00, night/));
  expect(screen.queryByTestId('open-hour')).toBeNull();
  expect(screen.queryByTestId('picked-row')).toBeNull();
});
