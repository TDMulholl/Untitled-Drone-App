import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import NowScreen from '../../src/app/(tabs)/index';
import { defaultData, type SavedData } from '../../src/data/backup';
import { usePlaceForecast } from '../../src/data/usePlaceForecast';
import { strings } from '../../src/strings/en';
import { mini4Pro, steadyWind } from '../core/helpers';
import { makeForecast, renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('../../src/data/usePlaceForecast');
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));

const refresh = jest.fn();
type Options = Parameters<typeof makeForecast>[0];

async function show(options: Options = {}, saved: Partial<SavedData> = {}) {
  const settings = { ...defaultData.settings, ...options.settings };
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: makeForecast({ ...options, settings }), loading: false, refresh });
  await renderWithData(<NowScreen />, { settings, ...saved });
  await screen.findByText('Ottawa, Ontario, Canada');
}

test('red gusts show the reason and the next good window', async () => {
  // Noon to 13:00 is gusty, and good hours follow until the evening.
  await show({ change: (index) => (index === 0 ? { gust10Ms: 44 / 3.6 } : {}) });
  expect(screen.getByText('Not now')).toBeTruthy();
  expect(screen.getByText('Gusts 44 km/h, limit 40')).toBeTruthy();
  expect(screen.getByText(/^Next good: Sat 13:00 to 17:00$/)).toBeTruthy();
  expect(screen.getByText('Updated 12 min ago')).toBeTruthy();
});

test('a good hour says how long it lasts', async () => {
  await show();
  expect(screen.getByText('Good to fly')).toBeTruthy();
  expect(screen.getByText('Good until Sat 17:00')).toBeTruthy();
});

test('an expired forecast shows no result', async () => {
  await show({ freshness: 'expired', ageMinutes: 1500 });
  expect(screen.getByText('Forecast too old. Connect to update.')).toBeTruthy();
  for (const text of ['Good to fly', 'Not now', 'Fly with care', 'Good']) expect(screen.queryByText(text)).toBeNull();
});

test('an old forecast shows a warning', async () => {
  await show({ freshness: 'old', ageMinutes: 400 });
  expect(screen.getByText(strings.age.old)).toBeTruthy();
  expect(screen.getByText('Good to fly')).toBeTruthy();
});

test('without a drone the app asks for one', async () => {
  await show();
  await fireEvent.press(screen.getByText('Pick your drone to check the return trip'));
  expect(router.push).toHaveBeenCalledWith('/drone/make');
});

test('the return trip shows the worst direction, all directions and the safety lines', async () => {
  await show({ settings: { drone: mini4Pro }, change: () => ({ gust10Ms: 5, winds: steadyWind(5) }) });
  expect(screen.getByText(/^500 m east: 29 s out, 1 min 11 s back$/)).toBeTruthy();
  for (const line of strings.returnTrip.safety) expect(screen.getByText(line)).toBeTruthy();
  expect(screen.queryByText('NW')).toBeNull();
  await fireEvent.press(screen.getByText('Show all directions'));
  for (const name of strings.returnTrip.shortDirections) expect(screen.getByText(name)).toBeTruthy();
});

test('the legal note shows only above 122 m', async () => {
  await show();
  expect(screen.queryByText(strings.now.legalNote)).toBeNull();
  await screen.unmount();
  await show({ settings: { heightM: 200 } });
  expect(screen.getByText(strings.now.legalNote)).toBeTruthy();
});

test('daily Kp and estimated gusts are labelled', async () => {
  await show({ kpDaily: Array.from({ length: 24 }, () => true) });
  expect(screen.getByText('daily value')).toBeTruthy();
  expect(screen.getByText(/estimate/, { exact: false })).toBeTruthy();
});

test('picking a later hour shows that hour', async () => {
  await show({ change: (index) => (index === 1 ? { gust10Ms: 44 / 3.6 } : {}) });
  await fireEvent.press(screen.getByLabelText(/^Sat 13:00/));
  expect(screen.getByText('Not good to fly')).toBeTruthy();
});

test('mapping shows the low sun note', async () => {
  await show({ settings: { purpose: 'mapping' } });
  expect(screen.getByText(strings.now.lowSun)).toBeTruthy();
});

test('likely fog shows a note, and damp air alone does not', async () => {
  await show({ change: () => ({ dewPointC: 14, visibilityKm: 0.5 }) });
  expect(screen.getByText(strings.now.fogLikely)).toBeTruthy();
  await screen.unmount();
  await show({ change: () => ({ dewPointC: 14 }) });
  expect(screen.queryByText(strings.now.fogLikely)).toBeNull();
});

test('missing data is listed as a reason', async () => {
  await show({ change: () => ({ visibilityKm: null }) });
  expect(screen.getByText('Visibility: no data')).toBeTruthy();
  expect(screen.getByText('Fly with care')).toBeTruthy();
});

test('no saved place offers to add one', async () => {
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: null, loading: false, refresh });
  await renderWithData(<NowScreen />, { places: [], selectedPlaceId: null });
  await fireEvent.press(await screen.findByText('Add a place'));
  expect(router.push).toHaveBeenCalledWith('/add-place');
});

test('no forecast offers to try again', async () => {
  (usePlaceForecast as jest.Mock).mockReturnValue({ data: null, loading: false, refresh });
  await renderWithData(<NowScreen />);
  await fireEvent.press(await screen.findByText('Try again'));
  expect(refresh).toHaveBeenCalled();
});

test('each hour shows a mark as well as a colour', async () => {
  await show({ hourCount: 2, change: (index) => (index === 0 ? { gust10Ms: 20 } : {}) });
  expect(screen.getByText(strings.marks.red)).toBeTruthy();
  expect(screen.getByText(strings.marks.green)).toBeTruthy();
});
