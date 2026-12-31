import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Dimensions, FlatList, Linking, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import PreflightScreen from '../../src/app/(tabs)/index';
import { limitKeys } from '../../src/core/limits';
import { defaultData, type SavedData } from '../../src/data/backup';
import { searchPlaces } from '../../src/data/placeSearch';
import type { WeatherAlert } from '../../src/data/alerts';
import { usePlaceAlerts } from '../../src/data/usePlaceAlerts';
import { saveReport, shareReport } from '../../src/data/reportFiles';
import { usePlaceForecast } from '../../src/data/usePlaceForecast';
import { strings } from '../../src/strings/en';
import { loadData } from '../../src/data/store';
import { readyColors } from '../../src/core/resultColors';
import { getLevelColors } from '../../src/ui/levelColors';
import { columnCount } from '../../src/ui/MeasureTiles';
import { letterHeight, spaceAbove, spaceBelow } from '../../src/ui/letterSpace';
import { SelectedTimeProvider, useOpenSummary } from '../../src/ui/SelectedTime';
import { openNavDrone } from '../../src/ui/navDrone';
import { mini4Pro, steadyWind } from '../core/helpers';
import { makeForecast, ottawa, renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('../../src/data/usePlaceForecast');
jest.mock('../../src/data/usePlaceAlerts');
jest.mock('../../src/data/reportFiles', () => ({ saveReport: jest.fn(), shareReport: jest.fn() }));
jest.mock('../../src/data/placeSearch', () => ({ ...jest.requireActual('../../src/data/placeSearch'), searchPlaces: jest.fn() }));
jest.mock('../../src/ui/navDrone', () => ({ openNavDrone: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));

const refresh = jest.fn();
const refreshAlerts = jest.fn();
const setAlerts = (alerts: WeatherAlert[], hasFailed = false) =>
  (usePlaceAlerts as jest.Mock).mockReturnValue({ alerts, hasFailed, checkedAt: '2027-01-02T16:55:00.000Z', refresh: refreshAlerts });
beforeEach(() => setAlerts([]));
type Options = Parameters<typeof makeForecast>[0];

async function show(options: Options = {}, saved: Partial<SavedData> = {}) {
  const settings = { ...defaultData.settings, ...options.settings };
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: makeForecast({ ...options, settings }), loading: false, refresh });
  await renderWithData(<PreflightScreen />, { settings, ...saved });
  await screen.findByText('Ottawa');
}

test('the main card has only the result, the next flight window and the age', async () => {
  // Noon to 13:00 is gusty, and good hours follow until the evening.
  await show({ change: (index) => (index === 0 ? { gust10Ms: 44 / 3.6 } : {}) });
  expect(screen.getByText('Poor conditions')).toBeTruthy();
  expect(screen.getByText(/^Next flight window: Sat 13:00 to 17:00$/)).toBeTruthy();
  expect(screen.getByText('Updated 12 min ago')).toBeTruthy();
  // The reason is on its own card and in the summary.
  const card = within(screen.getByTestId('main-card'));
  expect(card.getAllByText(/./).map((node) => node.props.children)).toEqual([
    'Ottawa', 'Updated 12 min ago', 'Poor conditions', 'Next flight window: Sat 13:00 to 17:00',
  ]);
});

test('a good hour says how long it lasts', async () => {
  await show();
  expect(screen.getByText('Good conditions')).toBeTruthy();
  expect(screen.getByText('Good until Sat 17:00')).toBeTruthy();
});

test('the main card has one height for every result and message', async () => {
  const gusty = (kmh: number) => ({ change: () => ({ gust10Ms: kmh / 3.6 }) });
  const cases: Options[] = [
    {}, // good, with one message
    { change: (index) => (index === 0 ? { gust10Ms: 44 / 3.6 } : {}) }, // poor, with a button
    { startTime: '2027-01-03T01:00:00.000Z', hourCount: 48 }, // good in the dark, with a message and a button
    gusty(30), gusty(60),
  ];
  const heights = [];
  for (const options of cases) {
    await show(options);
    const style = StyleSheet.flatten(screen.getByTestId('main-card').props.style);
    expect(style.flexGrow).toBeUndefined();
    heights.push(style.minHeight);
    await screen.unmount();
  }
  expect(heights[0]).toBeGreaterThan(100);
  expect(new Set(heights).size).toBe(1);
});

test('the space around letters and the letters fill the whole line', () => {
  const line = { fontSize: 32, lineHeight: 38 };
  expect(spaceAbove(line) + letterHeight(line.fontSize) + spaceBelow(line)).toBeCloseTo(line.lineHeight);
});

test('the symbol before the result is as high as its tall letters', async () => {
  await show();
  const { fontSize } = StyleSheet.flatten(screen.getByText('Good conditions').props.style);
  const symbol = StyleSheet.flatten(screen.getByTestId('result-symbol').props.style);
  expect(symbol.height).toBe(letterHeight(fontSize) * Dimensions.get('window').fontScale);
  expect(symbol.width).toBe(symbol.height);
});

test('an expired forecast shows no result', async () => {
  await show({ freshness: 'expired', ageMinutes: 1500 });
  expect(screen.getByText('Forecast too old. Connect to update.')).toBeTruthy();
  for (const text of ['Good conditions', 'Poor conditions', 'Fly with care', 'Good']) expect(screen.queryByText(text)).toBeNull();
});

test('an old forecast has a warning sign, explained in the summary', async () => {
  await show({ freshness: 'old', ageMinutes: 400, failures: ['kp'] });
  expect(screen.getByLabelText(strings.age.warning)).toBeTruthy();
  expect(screen.queryByText(strings.age.old)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: /^Good conditions/ }));
  expect(screen.getByText(strings.age.old)).toBeTruthy();
  expect(screen.getByText(strings.age.failed(strings.age.sources.kp))).toBeTruthy();
});

test('without a drone the app offers to pick one', async () => {
  await show();
  await fireEvent.press(screen.getByText('Pick your drone'));
  expect(router.push).toHaveBeenCalledWith('/drone/make');
});

test('the wind card says its height, and the popup also where the wind comes from', async () => {
  await show({ change: () => ({ winds: steadyWind(5, 270) }) });
  expect(screen.getByLabelText('Wind, 18 km/h, Good, at 122 m')).toBeTruthy();
  expect(screen.queryByText(/west/)).toBeNull();
  await fireEvent.press(screen.getByLabelText(/^Wind, /));
  expect(screen.getAllByText(/from the west/).length).toBeGreaterThan(0);
});

test('the legal note shows only above 122 m', async () => {
  await show();
  expect(screen.queryByText(strings.now.legalShort)).toBeNull();
  await screen.unmount();
  await show({ settings: { heightM: 200 } });
  expect(screen.getByText(strings.now.legalShort)).toBeTruthy();
});

test('daily Kp and estimated gusts are labelled', async () => {
  await show({ kpDaily: Array.from({ length: 24 }, () => true) });
  expect(screen.getByText('daily value')).toBeTruthy();
  expect(screen.getByText(/estimate/, { exact: false })).toBeTruthy();
});

test('picking a later hour shows that hour', async () => {
  await show({ change: (index) => (index === 1 ? { gust10Ms: 44 / 3.6 } : {}) });
  await fireEvent.press(screen.getByLabelText(/^Sat 2 Jan 13:00/));
  expect(screen.getByText('Poor conditions')).toBeTruthy();
});

test('mapping shows the low sun note', async () => {
  await show({ settings: { purpose: 'mapping' } });
  expect(screen.getByText(strings.now.lowSun)).toBeTruthy();
});

test('likely fog shows a note, and damp air alone does not', async () => {
  await show({ change: () => ({ dewPointC: 14, visibilityKm: 0.5 }) });
  expect(screen.getByText(strings.now.fogShort)).toBeTruthy();
  await screen.unmount();
  await show({ change: () => ({ dewPointC: 14 }) });
  expect(screen.queryByText(strings.now.fogShort)).toBeNull();
});

test('missing data shows on its own card', async () => {
  await show({ change: () => ({ visibilityKm: null }) });
  expect(screen.getByLabelText(/^Visibility, No data/)).toBeTruthy();
  expect(screen.getByText('Fly with care')).toBeTruthy();
});

test('no saved place offers to add one', async () => {
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: null, loading: false, refresh });
  await renderWithData(<PreflightScreen />, { places: [], selectedPlaceId: null });
  await fireEvent.press(await screen.findByText('Add a place'));
  expect(router.push).toHaveBeenCalledWith('/add-place');
});

test('the place can be changed without a forecast too', async () => {
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: null, loading: false, refresh });
  await renderWithData(<PreflightScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Change place: Ottawa, Ontario' }));
  expect(screen.getByRole('radio', { name: 'Ottawa, Ontario' })).toBeTruthy();
});

test('no forecast offers to try again', async () => {
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: null, loading: false, refresh });
  await renderWithData(<PreflightScreen />);
  await fireEvent.press(await screen.findByText('Try again'));
  expect(refresh).toHaveBeenCalled();
});

test('hours show a mark only when marks are switched on', async () => {
  const hours: Options = { hourCount: 2, change: (index) => (index === 0 ? { gust10Ms: 20 } : {}) };
  await show(hours);
  expect(screen.queryAllByText(/!/)).toHaveLength(0);
  await screen.unmount();
  await show(hours, { accessibility: { showMarks: true, colourblind: false } });
  expect(screen.getByText(strings.marks.red)).toBeTruthy();
  expect(screen.getByText(strings.marks.green)).toBeTruthy();
});

const backOf = (label: RegExp) => StyleSheet.flatten(screen.getByLabelText(label).props.style).backgroundColor;

test('the whole card has the colour of its result', async () => {
  const gusty: Options = { change: () => ({ gust10Ms: 20 }) };
  await show(gusty);
  expect(backOf(/^Gusts, .*Over limit/)).toBe(getLevelColors().red.back);
  expect(backOf(/^Wind, .*Good/)).toBe(getLevelColors().green.back);
  await screen.unmount();
  await show(gusty, { accessibility: { showMarks: false, colourblind: true } });
  expect(backOf(/^Gusts, .*Over limit/)).toBe(getLevelColors(readyColors.colourblind).red.back);
});

test('the drone and its limits are at the top, with a way to switch', async () => {
  await show({ settings: { drone: mini4Pro } });
  expect(screen.getByText('DJI Mini 4 Pro')).toBeTruthy();
  expect(screen.getByText(/^Max .* km\/h, -10 to 40°C, Average$/)).toBeTruthy();
  (router.push as jest.Mock).mockClear();
  await fireEvent.press(screen.getByRole('button', { name: 'Switch drone' }));
  expect(router.push).not.toHaveBeenCalled();
  expect(screen.getByRole('radio', { name: /^DJI Mini 4 Pro, .*, in use$/ }).props.accessibilityState).toEqual({ checked: true });
  await fireEvent.press(screen.getByText(strings.now.pickAnotherDrone));
  expect(router.push).toHaveBeenCalledWith('/drone/make');
});

test('a recent drone is back in use with two taps', async () => {
  const avata = { ...mini4Pro, id: 'avata', model: 'Avata 2' };
  await show({ settings: { drone: mini4Pro } }, { recentDrones: [{ drone: avata, edits: {} }] });
  await fireEvent.press(screen.getByRole('button', { name: 'Switch drone' }));
  await fireEvent.press(screen.getByRole('radio', { name: /^DJI Avata 2/ }));
  expect(screen.queryByText(strings.now.pickAnotherDrone)).toBeNull();
  await waitFor(async () => expect(await loadData()).toMatchObject({ settings: { drone: avata }, recentDrones: [{ drone: mini4Pro }] }));
});

test('NAV Drone opens from the top, with or without a drone', async () => {
  await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Open NAV Drone' }));
  expect(openNavDrone).toHaveBeenCalledTimes(1);
  // There is only one way to it on this page.
  expect(screen.getAllByText('Open NAV Drone')).toHaveLength(1);
});

test('the summary says that airspace is not checked', async () => {
  await show();
  await fireEvent.press(screen.getByRole('button', { name: /^Good conditions/ }));
  expect(screen.getByText(strings.navDrone.note)).toBeTruthy();
});

const barTime = () => screen.getByTestId('time-bar').props.accessibilityValue.text;
async function tapBar(x: number) {
  const touch = { nativeEvent: { locationX: x, pageX: x, pageY: 10 } };
  await fireEvent(screen.getByTestId('time-bar'), 'responderGrant', touch);
  await fireEvent(screen.getByTestId('time-bar'), 'responderRelease', touch);
}

test('the time bar and the hour buttons follow each other', async () => {
  // Noon on Saturday to 11:00 on Monday, so one point of the bar is one hour.
  await show({ hourCount: 48 });
  const bar = screen.getByTestId('time-bar');
  await fireEvent(bar, 'layout', { nativeEvent: { layout: { width: 48, height: 28, x: 0, y: 0 } } });
  await fireEvent.press(screen.getByLabelText(/^Sat 2 Jan 14:00/));
  expect(barTime()).toBe('Sat 2 Jan, 14:00: Yes');
  await tapBar(27.5);
  expect(barTime()).toBe('Sun 3 Jan, 15:00: Yes');
  expect(screen.getByText('Sun 3 Jan')).toBeTruthy();
  // The day is already above the bar, so its own title is left out.
  expect(screen.queryByText('Sun 3 Jan, 15:00: Yes')).toBeNull();
});

test('a tap on the bar inside one day scrolls the hour buttons along', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => undefined);
  await show({ startTime: '2027-01-02T05:00:00.000Z' });
  const bar = screen.getByTestId('time-bar');
  await fireEvent(bar, 'layout', { nativeEvent: { layout: { width: 24, height: 28, x: 0, y: 0 } } });
  scroll.mockClear();
  await tapBar(20.5);
  expect(scroll).toHaveBeenLastCalledWith({ offset: 20 * 54, animated: false });
});

const topOfPopup = () => StyleSheet.flatten(screen.getByTestId('sheet-top').props.style).backgroundColor;

test('the top of a popup has the colour of its card', async () => {
  const gusty: Options = { change: () => ({ gust10Ms: 20 }) };
  await show(gusty);
  await fireEvent.press(screen.getByLabelText(/^Gusts, /));
  expect(topOfPopup()).toBe(getLevelColors().red.back);
  expect(screen.getByText(strings.levels.red)).toBeTruthy();
  await screen.unmount();
  await show(gusty, { accessibility: { showMarks: false, colourblind: true } });
  await fireEvent.press(screen.getByLabelText(/^Gusts, /));
  expect(topOfPopup()).toBe(getLevelColors(readyColors.colourblind).red.back);
});

test('a popup without a limit, or with its limit off, has no result colour', async () => {
  await show({ settings: { limitsOff: ['kp'] } });
  const levelBacks: unknown[] = Object.values(getLevelColors()).map(({ back }) => back);
  for (const name of [/^Kp, /, /^Cloud, /]) {
    await fireEvent.press(screen.getByLabelText(name));
    expect(levelBacks).not.toContain(topOfPopup());
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  }
});

test('the hours run on through every day, and the date follows them', async () => {
  // Noon on Saturday to 11:00 on Monday. The hour of the page stays the same while looking around.
  await show({ hourCount: 48 });
  const hours = screen.getByTestId('hour-buttons');
  expect(hours.props.data).toHaveLength(48);
  const scrollTo = (hour: number) => fireEvent.scroll(hours, { nativeEvent: { contentOffset: { x: hour * 54, y: 0 }, contentSize: { width: 48 * 54, height: 44 }, layoutMeasurement: { width: 380, height: 44 } } });
  await fireEvent(hours, 'scrollBeginDrag');
  await scrollTo(11);
  expect(screen.getByText('Today, Sat 2 Jan')).toBeTruthy();
  await scrollTo(12);
  expect(screen.getByText('Sun 3 Jan')).toBeTruthy();
  await scrollTo(11);
  expect(screen.getByText('Today, Sat 2 Jan')).toBeTruthy();
  expect(screen.getByText('Good conditions')).toBeTruthy();
});

test('the place is a button that lists the saved places', async () => {
  const toronto = { id: 't', name: 'Toronto, Ontario, Canada', latitude: 43.7, longitude: -79.4 };
  await show({}, { places: [ottawa, toronto] });
  await fireEvent.press(screen.getByRole('button', { name: 'Change place: Ottawa, Ontario' }));
  expect(screen.getByRole('radio', { name: 'Ottawa, Ontario' }).props.accessibilityState.checked).toBe(true);
  await fireEvent.press(screen.getByRole('radio', { name: 'Toronto, Ontario' }));
  await waitFor(async () => expect((await loadData()).selectedPlaceId).toBe('t'));
  expect(screen.queryByRole('radio')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Change place: Toronto, Ontario' }));
  await fireEvent.press(screen.getByRole('button', { name: strings.now.mapOrLocation }));
  expect(router.push).toHaveBeenLastCalledWith('/add-place');
});

test('the top of the summary has the colour of the result', async () => {
  await show({ change: () => ({ gust10Ms: 20 }) });
  await fireEvent.press(screen.getByRole('button', { name: /^Poor conditions/ }));
  expect(topOfPopup()).toBe(getLevelColors().red.back);
});

test('the summary keeps flight windows inside and outside the available times apart', async () => {
  await show({ hourCount: 48, change: (index) => (index === 0 ? { gust10Ms: 20 } : {}), settings: { availableTimes: [{ days: [0], from: 10, to: 12 }] } });
  await fireEvent.press(screen.getByRole('button', { name: /^Poor conditions/ }));
  expect(within(screen.getByTestId('times-available')).getByText('Sun 10:00 to 12:00')).toBeTruthy();
  expect(within(screen.getByTestId('times-other')).getByText('Sat 13:00 to 17:00')).toBeTruthy();
});

test('the hours start on the current day, and the arrows change the day', async () => {
  // Noon on Saturday to 11:00 on Monday.
  await show({ hourCount: 48 });
  expect(screen.getByText('Today, Sat 2 Jan')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Previous day' }).props.accessibilityState.disabled).toBe(true);

  await fireEvent.press(screen.getByLabelText(/^Sat 2 Jan 14:00/));
  await fireEvent.press(screen.getByRole('button', { name: 'Next day' }));
  expect(screen.getByText('Sun 3 Jan')).toBeTruthy();
  // The same time of day stays picked.
  expect(barTime()).toBe('Sun 3 Jan, 14:00: Yes');

  await fireEvent.press(screen.getByRole('button', { name: 'Last day' }));
  // Monday ends at 11:00, so its first hour is picked.
  expect(barTime()).toMatch(/^Mon 4 Jan, 0:00/);
  expect(screen.getByRole('button', { name: 'Next day' }).props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByRole('button', { name: 'First day' }));
  expect(screen.getByText('Today, Sat 2 Jan')).toBeTruthy();
});

test('a card opens its limits, which can be changed there', async () => {
  await show({ change: () => ({ gust10Ms: 44 / 3.6 }) });
  await fireEvent.press(screen.getByLabelText(/^Gusts, /));
  expect(screen.getByText('4 km/h over the limit')).toBeTruthy();
  const limit = within(screen.getByTestId('limit-gust'));
  await fireEvent.changeText(limit.getByLabelText(strings.settings.redField('km/h')), '60');
  await fireEvent.press(limit.getByText(strings.settings.save));
  await waitFor(async () => expect((await loadData()).settings.edits.gust?.red).toBeCloseTo(60 / 3.6));
});

test('a limit can be turned off in its popup', async () => {
  await show();
  await fireEvent.press(screen.getByLabelText(/^Kp/));
  await fireEvent(within(screen.getByTestId('limit-kp')).getByRole('switch'), 'valueChange', false);
  await waitFor(async () => expect((await loadData()).settings.limitsOff).toEqual(['kp']));
});

test('the temperature popup has the low and the high limit', async () => {
  await show();
  await fireEvent.press(screen.getByLabelText(/^Temperature, /));
  expect(screen.getByTestId('limit-tempLow')).toBeTruthy();
  expect(screen.getByTestId('limit-tempHigh')).toBeTruthy();
});

test('the temperature popup shows the result of the limit that is still on', async () => {
  await show({ settings: { limitsOff: ['tempLow'] } });
  await fireEvent.press(screen.getByLabelText(/^Temperature, /));
  expect(screen.getByText(/°C below caution$/)).toBeTruthy();
});

test('the summary lists every limit, worst first, with how far each is from it', async () => {
  await show({ settings: { limitsOff: ['kp'] }, change: () => ({ gust10Ms: 44 / 3.6 }) });
  await fireEvent.press(screen.getByRole('button', { name: /^Poor conditions/ }));
  const rows = screen.getAllByTestId(/^summary-/);
  expect(rows).toHaveLength(9);
  expect(rows[0].props.testID).toBe('summary-gust');
  expect(within(rows[0]).getByText(/4 km\/h over the limit/)).toBeTruthy();
  expect(rows[8].props.testID).toBe('summary-kp');
  expect(within(rows[8]).getByText(strings.levels.off)).toBeTruthy();
  // A row leads to the popup of its measure.
  await fireEvent.press(rows[0]);
  expect(screen.getByTestId('limit-gust')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByTestId('limit-gust')).toBeNull();
});

test('the refresh button updates the forecast without opening the summary', async () => {
  await show();
  refresh.mockClear();
  await fireEvent.press(screen.getByRole('button', { name: strings.age.refresh }));
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(screen.queryAllByTestId(/^summary-/)).toHaveLength(0);
});

test('with every limit off, the app says that nothing is checked', async () => {
  await show({ settings: { limitsOff: [...limitKeys], severeOn: false } });
  expect(screen.getByText(strings.now.allLimitsOff)).toBeTruthy();
  expect(screen.queryByText('Good conditions')).toBeNull();
});

test('cards per row follow the width and the text size', () => {
  expect(columnCount(360, 1)).toBe(3);
  expect(columnCount(360, 1.3)).toBe(2);
  expect(columnCount(1000, 1)).toBe(3);
});

test('all threshold cards have the same size, with centred text', async () => {
  await show();
  const names = ['Wind', 'Gusts', 'Temperature', 'Rain chance', 'Rain', 'Cloud', 'Visibility', 'Kp', 'Satellites'];
  const sizes = names.map((name) => {
    const { width, minHeight, flexGrow, alignItems } = StyleSheet.flatten(screen.getByLabelText(new RegExp(`^${name}, `)).props.style);
    return JSON.stringify({ width, minHeight, flexGrow, alignItems });
  });
  expect(new Set(sizes).size).toBe(1);
  expect(sizes[0]).toContain('"alignItems":"center"');
});

test('The next flight window is a button that moves the hours and the time bar', async () => {
  await show({ change: (index) => (index < 2 ? { gust10Ms: 44 / 3.6 } : {}) });
  await fireEvent.press(screen.getByRole('button', { name: 'Next flight window: Sat 14:00 to 17:00' }));
  expect(barTime()).toBe('Sat 2 Jan, 14:00: Yes');
  expect(screen.getByText('Good until Sat 17:00')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Next flight window/ })).toBeNull();
  // It does not open the summary.
  expect(screen.queryAllByTestId(/^summary-/)).toHaveLength(0);
});

test('a popup shows its limits first, then the wind by height, and the flying height after that', async () => {
  await show();
  const isInOrder = (ids: string[]) => {
    const order = JSON.stringify(screen.toJSON());
    const positions = ids.map((id) => order.indexOf(`"testID":"${id}"`));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((first, second) => first - second));
  };
  await fireEvent.press(screen.getByLabelText(/^Wind, /));
  isInOrder(['sheet-top', 'limit-wind', 'wind-heights', 'height-slider']);
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  await fireEvent.press(screen.getByLabelText(/^Temperature, /));
  isInOrder(['sheet-top', 'limit-tempLow', 'limit-tempHigh', 'height-slider']);
});

test('the place popup finds a new place without leaving the page', async () => {
  (searchPlaces as jest.Mock).mockResolvedValue([{ id: 'h', name: 'Halifax, Nova Scotia, Canada', latitude: 44.6, longitude: -63.6 }]);
  await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Change place: Ottawa, Ontario' }));
  await fireEvent.changeText(screen.getByLabelText(strings.addPlace.search), 'Hal');
  await fireEvent.press(await screen.findByText('Halifax, Nova Scotia'));
  await waitFor(async () => expect((await loadData()).selectedPlaceId).toBe('h'));
  expect(screen.queryByLabelText(strings.addPlace.search)).toBeNull();
  expect(screen.getByRole('button', { name: 'Change place: Halifax, Nova Scotia' })).toBeTruthy();
});

test('Now brings back the current hour, after a pick or a swipe', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => undefined);
  await show({ hourCount: 48 });
  const nowButton = () => screen.queryByRole('button', { name: strings.now.backToNow });
  expect(nowButton()).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Next day' }));
  await fireEvent.press(nowButton()!);
  expect(barTime()).toBe('Sat 2 Jan, 12:00: Yes');
  expect(scroll).toHaveBeenLastCalledWith({ offset: 0, animated: false });
  expect(nowButton()).toBeNull();
  // A swipe to another day leaves the hour of the page alone, but the way back is still there.
  const hours = screen.getByTestId('hour-buttons');
  await fireEvent(hours, 'scrollBeginDrag');
  await fireEvent.scroll(hours, { nativeEvent: { contentOffset: { x: 20 * 54, y: 0 }, contentSize: { width: 48 * 54, height: 44 }, layoutMeasurement: { width: 380, height: 44 } } });
  scroll.mockClear();
  await fireEvent.press(nowButton()!);
  expect(scroll).toHaveBeenLastCalledWith({ offset: 0, animated: false });
  expect(screen.getByText('Today, Sat 2 Jan')).toBeTruthy();
});

test('wind, gusts and temperature say their height', async () => {
  await show({ settings: { heightM: 60 } });
  expect(screen.getByLabelText(/^Wind, .*at 60 m/)).toBeTruthy();
  expect(screen.getByLabelText(/^Gusts, .*estimate at 60 m/)).toBeTruthy();
  expect(screen.getByLabelText(/^Temperature, .*at 60 m/)).toBeTruthy();
});

test('the height card is left of the golden hour, and changes the height', async () => {
  await show();
  const order = JSON.stringify(screen.toJSON());
  expect(order.indexOf('Flying height, 122 m')).toBeGreaterThan(0);
  expect(order.indexOf('Flying height, 122 m')).toBeLessThan(order.indexOf('Golden hour, '));
  await fireEvent.press(screen.getByLabelText(/^Flying height, 122 m/));
  await fireEvent.changeText(screen.getByLabelText(strings.settings.height), '50');
  await fireEvent.press(screen.getByRole('button', { name: `${strings.settings.set} ${strings.settings.height}` }));
  await waitFor(async () => expect((await loadData()).settings.heightM).toBe(50));
  // The cards follow.
  expect(screen.getByLabelText(/^Flying height, 50 m/, { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByLabelText(/^Wind, .*at 50 m/, { includeHiddenElements: true })).toBeTruthy();
});

test('the wind popup lists the wind at different heights and up to where it is good', async () => {
  const winds = [{ heightM: 10, speedMs: 2, directionDeg: 270 }, { heightM: 130, speedMs: 14, directionDeg: 270 }];
  await show({ change: () => ({ winds }) });
  await fireEvent.press(screen.getByLabelText(/^Wind, /));
  const list = within(screen.getByTestId('wind-heights'));
  expect(list.getByText(strings.now.windHeights)).toBeTruthy();
  const rows = list.getAllByLabelText(/ m, /).map((row) => row.props.accessibilityLabel);
  expect(rows).toEqual([
    '122 m, 48 km/h, your height, Over limit', '60 m, 25 km/h, Caution', '45 m, highest good height', '30 m, 14 km/h, Good', '10 m, 7 km/h, Good',
  ]);
  expect(list.getByText('Good up to 45 m')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  await fireEvent.press(screen.getByLabelText(/^Gusts, /));
  expect(screen.queryByTestId('wind-heights')).toBeNull();
});

test.each([
  ['thunderstorm', 'Thunderstorm', strings.severe.thunderstorm], ['freezingRain', 'Freezing rain', strings.severe.freezingRain],
] as const)('%s names the rain card, turns it red and is explained in the popups', async (condition, name, reason) => {
  await show({ change: () => ({ condition, rainMm: 0.1 }) });
  expect(screen.getByText('Poor conditions')).toBeTruthy();
  expect(backOf(new RegExp(`^${name}, 0.1 mm/h, Unsafe`))).toBe(getLevelColors().red.back);
  await fireEvent.press(screen.getByLabelText(new RegExp(`^${name}, `)));
  expect(screen.getByText(reason)).toBeTruthy();
  expect(topOfPopup()).toBe(getLevelColors().red.back);
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Poor conditions/ }));
  const [first] = screen.getAllByTestId(/^summary-/);
  expect(first.props.testID).toBe('summary-rainAmount');
  expect(within(first).getByText(reason)).toBeTruthy();
});

test('snow names both rain cards, without changing their limits', async () => {
  await show({ change: () => ({ condition: 'snow', rainMm: 0.4 }) });
  expect(screen.getByLabelText('Snow, 0.4 mm/h, Over limit, melted')).toBeTruthy();
  expect(screen.getByLabelText('Snow chance, 0%, Good')).toBeTruthy();
});

test('unknown weather shows on the rain card', async () => {
  await show({ change: () => ({ condition: null }) });
  expect(screen.getByText('Fly with care')).toBeTruthy();
  expect(screen.getByLabelText(/^Rain, 0.0 mm\/h, No data/)).toBeTruthy();
});

test('freezing rain and thunderstorms can be turned off in the rain popup', async () => {
  await show({ change: () => ({ condition: 'thunderstorm' }) });
  await fireEvent.press(screen.getByLabelText(/^Thunderstorm, /));
  await fireEvent(screen.getByRole('switch', { name: strings.settings.severe }), 'valueChange', false);
  await waitFor(async () => expect((await loadData()).settings.severeOn).toBe(false));
});

test('with every limit off, freezing rain and storms are still named as checked', async () => {
  await show({ settings: { limitsOff: [...limitKeys] } });
  expect(screen.getByText(strings.now.onlySevereOn)).toBeTruthy();
  expect(screen.queryByText(strings.now.allLimitsOff)).toBeNull();
});

test('the golden hour card opens the light planner for the chosen hour', async () => {
  await show();
  await fireEvent.press(screen.getByLabelText(/^Golden hour, /));
  // Noon in Ottawa on 2 January.
  expect(screen.getByText('Sat 2 Jan, 12:00')).toBeTruthy();
  expect(screen.getByText('Sun in the south (178°), 22° high')).toBeTruthy();
  expect(screen.getByText('Shadows are 2.5 times the height of an object and point north.')).toBeTruthy();
  expect(screen.getByText(/^Morning: 7:4\d to 8:\d\d$/)).toBeTruthy();
  const rows = within(screen.getByTestId('sun-hours')).getAllByLabelText(/, sun /).map((row) => row.props.accessibilityLabel);
  expect(rows).toHaveLength(9);
  expect(rows[4]).toBe('12:00, sun in the south, 22° high, shadow 2.5×');
  expect(rows[0]).toMatch(/^8:00, sun in the southeast, \d° high, shadow over 20×$/);
});

test('the light planner says when the sun is down', async () => {
  await show({ startTime: '2027-01-02T05:00:00.000Z' });
  await fireEvent.press(screen.getByLabelText(/^Golden hour, /));
  expect(screen.getByText(strings.light.sunDown)).toBeTruthy();
  expect(screen.queryByText(/^Shadows are/)).toBeNull();
  expect(screen.queryByTestId('sun-compass')).toBeNull();
  // The daylight hours of that day are still there to plan with.
  expect(within(screen.getByTestId('sun-hours')).getAllByLabelText(/, sun /)).toHaveLength(9);
});

const snowfall: WeatherAlert = {
  id: 'alert-1', name: 'snowfall warning', area: 'Ottawa North - Kanata - Orléans', text: 'Heavy snow is expected.\n\nWhat:\nSnowfall amounts of 15 cm.',
  issued: '2027-01-02T15:12:00.000Z', starts: '2027-01-02T20:00:00.000Z', ends: '2027-01-03T06:00:00.000Z', expires: '2027-01-03T07:12:00.000Z', colour: 'yellow', impact: 'Moderate', confidence: 'High',
};

test('without an alert there is no alert line', async () => {
  await show();
  expect(screen.queryByTestId('alerts')).toBeNull();
});

test('an official alert shows its exact name, and its popup the whole text with the source', async () => {
  setAlerts([snowfall]);
  await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Environment Canada alert: snowfall warning' }));
  expect(screen.getByText('Ottawa North - Kanata - Orléans')).toBeTruthy();
  expect(screen.getByText('From Sat 15:00 until Sun 1:00. Issued Sat 10:12.')).toBeTruthy();
  expect(screen.getByText('Colour: yellow. Impact: Moderate. Confidence: High.')).toBeTruthy();
  expect(screen.getByText(snowfall.text)).toBeTruthy();
  expect(screen.getByText('Data Source: Environment and Climate Change Canada')).toBeTruthy();
  expect(screen.getByText(strings.alerts.note)).toBeTruthy();
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  await fireEvent.press(screen.getByRole('link', { name: strings.alerts.licence }));
  expect(open).toHaveBeenCalledWith('https://eccc-msc.github.io/open-data/licence/readme_en/');
});

test('more than one alert shows the first name and the number of others', async () => {
  setAlerts([snowfall, { ...snowfall, id: 'alert-2', name: 'wind warning' }]);
  await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Environment Canada alert: snowfall warning, and 1 more' }));
  expect(screen.getByText('wind warning')).toBeTruthy();
});

test('an alert does not change the result', async () => {
  setAlerts([snowfall]);
  await show();
  expect(screen.getByText('Good conditions')).toBeTruthy();
});

test('a failed alert check gets the warning sign, explained in the summary', async () => {
  setAlerts([], true);
  await show();
  expect(screen.getByLabelText(strings.age.warning)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Good conditions/ }));
  expect(screen.getByText('Could not update: weather alerts')).toBeTruthy();
});

test('refresh also asks for alerts', async () => {
  await show();
  await fireEvent.press(screen.getByLabelText(strings.age.refresh));
  expect(refresh).toHaveBeenCalled();
  expect(refreshAlerts).toHaveBeenCalled();
});

describe('steps of 15 minutes', () => {
  // Noon to 13:00 is 10 degrees, and it warms by 4 degrees an hour.
  const warming = { change: (index: number) => ({ tempC: 10 + index * 4, visibilityKm: 20 }) };
  const quarter = { time: '2027-01-02T18:30:00.000Z', tempC: 9, dewPointC: 1, visibilityKm: 3, gust10Ms: 20, rainMm: 0, winds: steadyWind(3).slice(0, 2) };

  // Moves the mark slowly by a number of steps.
  async function drag(steps: number) {
    const bar = screen.getByTestId('time-bar');
    await fireEvent(bar, 'layout', { nativeEvent: { layout: { width: 400, height: 28, x: 0, y: 0 } } });
    const at = (x: number) => ({ nativeEvent: { pageX: x, pageY: 5, locationX: x, timestamp: x * 50 } });
    await fireEvent(bar, 'responderGrant', at(0));
    for (let x = 5; x <= steps * 5; x += 5) await fireEvent(bar, 'responderMove', at(x));
    await fireEvent(bar, 'responderRelease', at(steps * 5));
  }

  test('the bubble shows the time, and a slow drag moves it by 15 minutes', async () => {
    await show(warming);
    const bubble = () => within(screen.getByTestId('bar-bubble')).getByText(/./).props.children;
    expect(bubble()).toBe('Now');
    await fireEvent.press(screen.getByLabelText(/^Sat 2 Jan 13:00/));
    expect(bubble()).toBe('13:00');
    await drag(2);
    expect(bubble()).toBe('13:30');
    expect(barTime()).toBe('Sat 2 Jan, 13:30: Yes');
    // The hour it is in stays marked.
    expect(screen.getByLabelText(/^Sat 2 Jan 13:00/).props.accessibilityState.selected).toBe(true);
  });

  test('a card between two hours says that it is an estimate', async () => {
    await show(warming, { settings: { ...defaultData.settings, heightM: 10 } });
    await fireEvent.press(screen.getByLabelText(/^Sat 2 Jan 13:00/));
    await drag(2);
    await fireEvent.press(screen.getByLabelText(/^Temperature, /));
    expect(screen.getByText(/^At 13:30: 16°C/)).toBeTruthy();
    expect(screen.getByText('Estimated from the forecasts for 13:00 and 14:00.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await fireEvent.press(screen.getByLabelText(/^Rain chance, /));
    expect(screen.getByText('This hour: 0%')).toBeTruthy();
    expect(screen.getByText('The forecast gives one value for 13:00 to 14:00.')).toBeTruthy();
  });

  test('a real 15-minute forecast decides the result, without the word estimate', async () => {
    await show({ ...warming, quarters: [quarter] });
    await fireEvent.press(screen.getByLabelText(/^Sat 2 Jan 13:00/));
    expect(screen.getByText('Good conditions')).toBeTruthy();
    await drag(2);
    expect(screen.getByText('Poor conditions')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Visibility, /));
    expect(screen.getByText(/^At 13:30: 3/)).toBeTruthy();
    expect(screen.queryByText(/Estimated/)).toBeNull();
  });

  test('now is the 15 minutes in progress, and quarters that have passed count as now', async () => {
    await show({ ...warming, now: '2027-01-02T17:40:00.000Z', quarters: [{ ...quarter, time: '2027-01-02T17:30:00.000Z' }] });
    // The hour is good and this quarter isn't. The result, the button and the bar agree.
    expect(screen.getByText('Poor conditions')).toBeTruthy();
    expect(screen.getByLabelText('Sat 2 Jan 12:00, Over limit')).toBeTruthy();
    expect(within(screen.getByTestId('bar-bubble')).getByText('Now')).toBeTruthy();
    await drag(2);
    expect(within(screen.getByTestId('bar-bubble')).getByText('13:00')).toBeTruthy();
    // Away from now, so the button back shows.
    await fireEvent.press(screen.getByRole('button', { name: strings.now.backToNow }));
    expect(within(screen.getByTestId('bar-bubble')).getByText('Now')).toBeTruthy();
  });

  test('The next flight window goes to the quarter it starts at', async () => {
    const early = [15, 30, 45].map((minutes) => ({ ...quarter, visibilityKm: 20, gust10Ms: minutes < 30 ? 20 : 2, time: new Date(Date.parse('2027-01-02T17:00:00.000Z') + minutes * 60_000).toISOString() }));
    await show({ change: (index) => (index === 0 ? { gust10Ms: 20 } : {}), quarters: early });
    await fireEvent.press(screen.getByText('Next flight window: Sat 12:30 to 17:00'));
    expect(within(screen.getByTestId('bar-bubble')).getByText('12:30')).toBeTruthy();
    expect(screen.getByText('Good conditions')).toBeTruthy();
  });
});

test('the summary keeps the detail for problems, and good measures take one line', async () => {
  await show({ change: () => ({ gust10Ms: 44 / 3.6 }) });
  await fireEvent.press(screen.getByRole('button', { name: /^Poor conditions/ }));
  expect(within(screen.getByTestId('summary-gust')).getByText(/Caution 28 km\/h, over limit 40 km\/h/)).toBeTruthy();
  expect(within(screen.getByTestId('summary-wind')).getAllByText(/./).map((node) => node.props.children)).toEqual(['Wind', expect.any(String), 'Good']);
});

test('on a small phone the date has room beside the Now button', async () => {
  const size = jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 360, height: 640, scale: 2, fontScale: 1 });
  try {
    await show({ hourCount: 48 });
    expect(screen.getByText('Today, Sat 2 Jan')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Sat 2 Jan 13:00/));
    expect(screen.getByText('Sat 2 Jan')).toBeTruthy();
  } finally {
    size.mockRestore();
  }
});

test('air that is colder at the ground than above decides the temperature, and the popup shows both', async () => {
  await show({ change: () => ({ tempC: 1, airDifferences: [{ heightM: 80, differenceC: 5 }, { heightM: 122, differenceC: 6 }] }) });
  const tile = screen.getByLabelText('Temperature, 1°C, Caution, at the ground');
  await fireEvent.press(tile);
  expect(screen.getByText('Ground 1°C, at 122 m 7°C. The colder one counts.')).toBeTruthy();
});

async function openShare(saved: Partial<SavedData> = {}) {
  await show({}, saved);
  await fireEvent.press(screen.getByRole('button', { name: /^Good conditions/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Share report' }));
}
const newestReport = () => (shareReport as jest.Mock).mock.lastCall as [string, string, string];

test('a client report covers the flight window and has the job and the saved name', async () => {
  await openShare({ reportName: 'Example Aerial' });
  expect(screen.getByText('Ottawa, Ontario, Sat 2 Jan, 12:00 to 17:00')).toBeTruthy();
  expect(screen.queryByLabelText('Notes (optional)')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Job name (optional)'), 'Roof survey');
  await fireEvent.press(screen.getByRole('button', { name: 'Share PDF' }));
  const [page, fileName] = newestReport();
  expect(fileName).toBe('flight-conditions-ottawa-2027-01-02.pdf');
  for (const part of ['Flight conditions', 'Example Aerial', 'Roof survey', '12:00 to 17:00']) expect(page).toContain(part);
});

test('a record is for the shown time and has the notes, and a name can be added in place', async () => {
  await openShare();
  await fireEvent.press(screen.getByRole('radio', { name: 'For my records' }));
  expect(screen.getByText('Ottawa, Ontario, Sat 2 Jan, 12:00')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Notes (optional)'), 'New propellers');
  await fireEvent.press(screen.getByText('Add your name'));
  await fireEvent.changeText(screen.getByLabelText(strings.report.name), 'Example Aerial');
  await fireEvent.press(screen.getByRole('button', { name: 'Share PDF' }));
  const [page, fileName] = newestReport();
  expect(fileName).toBe('preflight-record-ottawa-2027-01-02.pdf');
  for (const part of ['Preflight weather record', 'New propellers', 'Example Aerial']) expect(page).toContain(part);
  await waitFor(async () => expect((await loadData()).reportName).toBe('Example Aerial'));
});

test('a report that fails says so, and can be tried again', async () => {
  (shareReport as jest.Mock).mockRejectedValueOnce(new Error('full'));
  await openShare();
  await fireEvent.press(screen.getByRole('button', { name: 'Share PDF' }));
  expect(await screen.findByText(strings.report.failed.share)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Share PDF' }).props.accessibilityState).toEqual({ disabled: false });
});

test('a report can be saved on the phone, and the popup says so', async () => {
  (saveReport as jest.Mock).mockResolvedValueOnce(false).mockResolvedValueOnce(true).mockRejectedValueOnce(new Error('full'));
  await openShare({ accessibility: { showMarks: false, colourblind: true } });
  const save = () => fireEvent.press(screen.getByRole('button', { name: 'Save PDF' }));
  await save();
  expect(screen.queryByText(strings.report.saved)).toBeNull();
  await save();
  expect(await screen.findByText(strings.report.saved)).toBeTruthy();
  const [page, fileName] = (saveReport as jest.Mock).mock.lastCall as [string, string];
  expect(fileName).toBe('flight-conditions-ottawa-2027-01-02.pdf');
  // Others know the standard colours, so a report never follows the pilot's own.
  expect(page).toContain(readyColors.standard.green);
  expect(page).not.toContain(readyColors.colourblind.green);
  await save();
  expect(await screen.findByText(strings.report.failed.save)).toBeTruthy();
});

function WidgetTap({ placeId }: { placeId: string }) {
  const openSummary = useOpenSummary();
  return <Text onPress={() => openSummary(placeId)}>tap the widget</Text>;
}

test('a tap on the widget opens the summary for now, each time', async () => {
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: makeForecast(), loading: false, refresh });
  await renderWithData(<SelectedTimeProvider><WidgetTap placeId={ottawa.id} /><PreflightScreen /></SelectedTimeProvider>);
  await screen.findByText('Ottawa');
  await fireEvent.press(screen.getByLabelText(/Sat 2 Jan 14:00/));
  for (let tap = 0; tap < 2; tap++) {
    await fireEvent.press(screen.getByText('tap the widget'));
    expect(screen.getByText('Ottawa, Ontario, Sat 2 Jan, 12:00')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Ottawa, Ontario, Sat 2 Jan, 12:00')).toBeNull();
  }
});

test('a widget tap for another place opens nothing here', async () => {
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: makeForecast(), loading: false, refresh });
  await renderWithData(<SelectedTimeProvider><WidgetTap placeId="elsewhere" /><PreflightScreen /></SelectedTimeProvider>);
  await screen.findByText('Ottawa');
  await fireEvent.press(screen.getByText('tap the widget'));
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
});
