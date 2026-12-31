import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { getCurrentPositionAsync, requestForegroundPermissionsAsync } from 'expo-location';
import { router } from 'expo-router';
import { AppState, StyleSheet, Text } from 'react-native';

import PlacesScreen from '../../src/app/(tabs)/places';
import AddPlaceScreen from '../../src/app/add-place';
import { getPlaceForecast } from '../../src/data/forecastService';
import { searchPlaces, type Place } from '../../src/data/placeSearch';
import { addPlace, removePlace } from '../../src/data/places';
import { defaultData } from '../../src/data/backup';
import { loadData } from '../../src/data/store';
import { strings } from '../../src/strings/en';
import { getLevelColors } from '../../src/ui/levelColors';
import { SelectedTimeProvider, useSelectedTime, useVisit } from '../../src/ui/SelectedTime';
import { makeForecast, ottawa, renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { Stack: { Screen: () => null }, router: { push: jest.fn(), navigate: jest.fn(), back: jest.fn() }, useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});
jest.mock('expo-location', () => ({
  Accuracy: { Low: 2 }, requestForegroundPermissionsAsync: jest.fn(), getCurrentPositionAsync: jest.fn(),
}));
jest.mock('@maplibre/maplibre-react-native', () => {
  const { View } = require('react-native');
  return { Map: View, Camera: View, Marker: View };
});
jest.mock('../../src/data/forecastService', () => ({ getPlaceForecast: jest.fn(), forgetPlace: jest.fn() }));
jest.mock('../../src/data/placeSearch', () => ({ ...jest.requireActual('../../src/data/placeSearch'), searchPlaces: jest.fn() }));

const place = (name: string, latitude: number): Place => ({ id: `${latitude},-80`, name, latitude, longitude: -80 });
const windy = place('Windy', 50);
const late = place('Late', 51);
const soon = place('Soon', 52);
const getForecast = getPlaceForecast as jest.Mock;
const redHour = { gust10Ms: 44 / 3.6 };

beforeEach(() => {
  jest.clearAllMocks();
  getForecast.mockImplementation(async ({ name }: Place) => makeForecast({
    change: (index) => (name === 'Windy' || (name === 'Late' && index < 2) ? redHour : {}),
  }));
});

const manyPlaces = { places: [windy, late, soon], selectedPlaceId: windy.id, widgetPlaceId: windy.id };

test('places are sorted by next flight window, and ones without a window come last', async () => {
  await renderWithData(<PlacesScreen />, manyPlaces);
  await screen.findByText('Next flight window: Sat 14:00 to 17:00');
  // A place that is good now says until when.
  expect(screen.getByText('Good until Sat 17:00')).toBeTruthy();
  const names = screen.getAllByTestId('place-name').map((node) => node.props.children);
  expect(names).toEqual(['Soon', 'Late', 'Windy']);
  expect(screen.getAllByText('Gusts 44 km/h, limit 40')).toHaveLength(2);
  expect(screen.getByText(strings.now.noWindow)).toBeTruthy();
});

test('places with a flight window inside the available times come first', async () => {
  // Late is good from 14:00. Soon is good until 14:00.
  const availableTimes = [{ days: [6], from: 14, to: 16 }];
  getForecast.mockImplementation(async ({ name }: Place) => makeForecast({
    settings: { availableTimes }, change: (index) => ((name === 'Soon') === (index >= 2) ? redHour : {}),
  }));
  await renderWithData(<PlacesScreen />, { places: [soon, late], selectedPlaceId: soon.id, settings: { ...defaultData.settings, availableTimes } });
  await screen.findByText('Next flight window: Sat 14:00 to 16:00');
  expect(screen.getAllByTestId('place-name').map((node) => node.props.children)).toEqual(['Late', 'Soon']);
  expect(screen.getByText(/None in your times/)).toBeTruthy();
});

test('a place with an old or missing forecast shows no colour', async () => {
  getForecast.mockImplementation(async ({ name }: Place) => (name === 'Soon' ? null : makeForecast({ freshness: 'expired' })));
  await renderWithData(<PlacesScreen />, { ...manyPlaces, places: [soon, late] });
  expect(await screen.findByText(strings.places.noForecast)).toBeTruthy();
  expect(screen.getByText(strings.now.expired)).toBeTruthy();
  expect(screen.queryByText('Good conditions')).toBeNull();
});

test('tapping a place opens it on the Now screen', async () => {
  await renderWithData(<PlacesScreen />, manyPlaces);
  await fireEvent.press(await screen.findByText('Late'));
  expect(router.navigate).toHaveBeenCalledWith('/');
  await waitFor(async () => expect((await loadData()).selectedPlaceId).toBe(late.id));
});

test('tapping a place goes back to the current time, also for the place that is already open', async () => {
  const times: (string | null)[] = [];
  const visits: number[] = [];
  function Shown() {
    const [time, setTime] = useSelectedTime(windy.id);
    times.push(time);
    visits.push(useVisit());
    return <Text onPress={() => setTime('2027-01-03T17:00:00.000Z')}>Pick a time</Text>;
  }
  await renderWithData(<SelectedTimeProvider><Shown /><PlacesScreen /></SelectedTimeProvider>, manyPlaces);
  await screen.findByText('Good until Sat 17:00');
  await fireEvent.press(screen.getByText('Pick a time'));
  expect(times.at(-1)).toBe('2027-01-03T17:00:00.000Z');
  await fireEvent.press(screen.getByText('Windy'));
  expect(times.at(-1)).toBeNull();
  // Preflight starts afresh with each visit, so hours that were only swiped go back as well.
  expect(visits.at(-1)).toBe(visits[0] + 1);
});

test('at most three places load at once', async () => {
  const waiting: (() => void)[] = [];
  getForecast.mockImplementation(() => new Promise((resolve) => { waiting.push(() => resolve(null)); }));
  const places = [50, 51, 52, 53, 54].map((latitude) => place(`Place ${latitude}`, latitude));
  await renderWithData(<PlacesScreen />, { places });
  await waitFor(() => expect(waiting).toHaveLength(3));
  await act(async () => waiting[0]());
  expect(waiting).toHaveLength(4);
});

test('removing the selected place selects the next, and clears the widget place', () => {
  const data = { ...defaultData, ...manyPlaces };
  expect(removePlace(data, windy.id)).toMatchObject({ places: [late, soon], selectedPlaceId: late.id, widgetPlaceId: null });
  expect(removePlace({ ...data, selectedPlaceId: soon.id }, soon.id).selectedPlaceId).toBe(late.id);
  expect(removePlace({ ...data, places: [windy] }, windy.id).selectedPlaceId).toBeNull();
  expect(removePlace(data, late.id)).toMatchObject({ selectedPlaceId: windy.id, widgetPlaceId: windy.id });
});

test('adding the same spot twice keeps one', () => {
  const data = addPlace(addPlace(defaultData, soon), { ...soon, name: 'Again' });
  expect(data.places).toEqual([soon]);
  expect(data.selectedPlaceId).toBe(soon.id);
});

describe('removing a place', () => {
  const askToRemoveWindy = async () => {
    await renderWithData(<PlacesScreen />, manyPlaces);
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove Windy' }));
  };

  test('the X asks first, and a yes removes only that place', async () => {
    await askToRemoveWindy();
    expect(screen.getByText('Remove Windy?')).toBeTruthy();
    expect((await loadData()).places).toHaveLength(3);
    await fireEvent.press(screen.getByRole('button', { name: strings.places.confirmRemove }));
    await waitFor(async () => expect((await loadData()).places).toEqual([late, soon]));
    expect(screen.queryByText('Windy')).toBeNull();
    expect(screen.queryByText('Remove Windy?')).toBeNull();
  });

  test('a no keeps the place', async () => {
    await askToRemoveWindy();
    await fireEvent.press(screen.getByRole('button', { name: strings.places.keep }));
    expect(screen.queryByText('Remove Windy?')).toBeNull();
    expect((await loadData()).places).toHaveLength(3);
  });

  test('the X does not open the place', async () => {
    await askToRemoveWindy();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});

test('Add a place comes before the places', async () => {
  await renderWithData(<PlacesScreen />, manyPlaces);
  await screen.findByText('Late');
  const page = JSON.stringify(screen.toJSON());
  expect(page.indexOf(strings.places.add)).toBeGreaterThan(-1);
  expect(page.indexOf(strings.places.add)).toBeLessThan(page.indexOf('place-name'));
});

test('refusing location still allows a search', async () => {
  (requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
  (searchPlaces as jest.Mock).mockResolvedValue([ottawa]);
  await renderWithData(<AddPlaceScreen />, { places: [], selectedPlaceId: null });
  await fireEvent.press(screen.getByText(strings.addPlace.useLocation));
  expect(await screen.findByText(strings.addPlace.locationRefused)).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText(strings.addPlace.search), 'Ottawa');
  await fireEvent.press(screen.getByText(strings.addPlace.searchButton));
  await fireEvent.press(await screen.findByText('Ottawa, Ontario'));
  await waitFor(async () => expect((await loadData()).places).toEqual([ottawa]));
  expect(router.back).toHaveBeenCalled();
});

describe('search while typing', () => {
  const search = searchPlaces as jest.Mock;
  const type = async (typed: string) => fireEvent.changeText(screen.getByLabelText(strings.addPlace.search), typed);
  const wait = (ms: number) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

  test('matches appear without pressing Search, after one request for quick typing', async () => {
    search.mockResolvedValue([ottawa]);
    await renderWithData(<AddPlaceScreen />);
    for (const typed of ['O', 'Ot', 'Ott']) await type(typed);
    expect(await screen.findByText('Ottawa, Ontario')).toBeTruthy();
    expect(search.mock.calls.map(([typed]) => typed)).toEqual(['Ott']);
  });

  test('a slow answer to older text is ignored', async () => {
    let answerOld: (places: Place[]) => void = () => undefined;
    search.mockImplementation((typed: string) => (typed === 'Lat' ? new Promise((resolve) => { answerOld = resolve; }) : Promise.resolve([ottawa])));
    await renderWithData(<AddPlaceScreen />);
    await type('Lat');
    await wait(400);
    await type('Ott');
    expect(await screen.findByText('Ottawa, Ontario')).toBeTruthy();
    await act(async () => answerOld([late]));
    expect(screen.queryByText('Late')).toBeNull();
  });

  test('clearing the text clears the matches', async () => {
    search.mockResolvedValue([ottawa]);
    await renderWithData(<AddPlaceScreen />);
    await type('Ott');
    await screen.findByText('Ottawa, Ontario');
    await type('');
    expect(screen.queryByText('Ottawa, Ontario')).toBeNull();
    await wait(400);
    expect(screen.queryByText(strings.addPlace.noMatch)).toBeNull();
  });
});

test('the phone location becomes a place', async () => {
  (requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  (getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: { latitude: 45.12345, longitude: -75.98765 } });
  await renderWithData(<AddPlaceScreen />, { places: [], selectedPlaceId: null });
  await fireEvent.press(screen.getByText(strings.addPlace.useLocation));
  await waitFor(async () => expect((await loadData()).places[0]).toMatchObject({ name: 'My location', latitude: 45.123 }));
});

test('a pin on the map becomes a named place', async () => {
  await renderWithData(<AddPlaceScreen />, { places: [], selectedPlaceId: null });
  await fireEvent(screen.getByTestId('pin-map'), 'press', { nativeEvent: { lngLat: [-75.5, 45.5] } });
  await fireEvent.changeText(screen.getByLabelText(strings.addPlace.pinName), 'Back field');
  await fireEvent.press(screen.getByText(strings.addPlace.savePin));
  await waitFor(async () => expect((await loadData()).places[0]).toMatchObject({ name: 'Back field', latitude: 45.5, longitude: -75.5 }));
});

test('a failed search says so', async () => {
  (searchPlaces as jest.Mock).mockRejectedValue(new Error('offline'));
  await renderWithData(<AddPlaceScreen />);
  await fireEvent.changeText(screen.getByLabelText(strings.addPlace.search), 'Ottawa');
  await fireEvent.press(screen.getByText(strings.addPlace.searchButton));
  expect(await screen.findByText(strings.addPlace.searchFailed)).toBeTruthy();
});

test('coming back to the app loads the places again', async () => {
  const listen = AppState.addEventListener as jest.Mock; // already a mock in the test setup
  await renderWithData(<PlacesScreen />, manyPlaces);
  await screen.findByText('Next flight window: Sat 14:00 to 17:00');
  const before = getForecast.mock.calls.length;
  await act(async () => { for (const [, listener] of listen.mock.calls) listener('active'); });
  expect(getForecast.mock.calls.length).toBe(before + 3);
});

test('a forecast over 6 hours old says so', async () => {
  getForecast.mockImplementation(async () => makeForecast({ freshness: 'old', ageMinutes: 420 }));
  await renderWithData(<PlacesScreen />, { ...manyPlaces, places: [soon] });
  // Once for the page and once on the place itself.
  expect(await screen.findAllByText('Updated 7 h ago')).toHaveLength(2);
});

describe('the last update', () => {
  const ages: Record<string, number> = { Windy: 3, Late: 41, Soon: 3 };
  const withAges = () => getForecast.mockImplementation(async ({ name }: Place) => makeForecast({ ageMinutes: ages[name] }));

  test('the page says how old the oldest forecast is', async () => {
    withAges();
    await renderWithData(<PlacesScreen />, manyPlaces);
    expect(await screen.findByText('Oldest: updated 41 min ago')).toBeTruthy();
  });

  test('forecasts of the same age are simply updated', async () => {
    withAges();
    await renderWithData(<PlacesScreen />, { ...manyPlaces, places: [windy, soon] });
    expect(await screen.findByText('Updated 3 min ago')).toBeTruthy();
  });

  test('the button asks for new weather for every place', async () => {
    withAges();
    await renderWithData(<PlacesScreen />, manyPlaces);
    await screen.findByText('Oldest: updated 41 min ago');
    getForecast.mockClear();
    getForecast.mockImplementation(async () => makeForecast({ ageMinutes: 0 }));
    await fireEvent.press(screen.getByRole('button', { name: strings.places.refresh }));
    expect(await screen.findByText('Updated just now')).toBeTruthy();
    expect(getForecast.mock.calls.map(([, , options]) => options.force)).toEqual([true, true, true]);
    expect(screen.getByRole('button', { name: strings.places.refresh }).props.accessibilityState.disabled).toBe(false);
  });

  test('while updating, the button waits and the page says so', async () => {
    withAges();
    await renderWithData(<PlacesScreen />, manyPlaces);
    await screen.findByText('Oldest: updated 41 min ago');
    getForecast.mockImplementation(() => new Promise(() => undefined));
    await fireEvent.press(screen.getByRole('button', { name: strings.places.refresh }));
    expect(screen.getByText(strings.age.refreshing)).toBeTruthy();
    expect(screen.getByRole('button', { name: strings.places.refresh }).props.accessibilityState.disabled).toBe(true);
  });

  test('a failed update says so', async () => {
    getForecast.mockImplementation(async () => makeForecast({ failures: ['weather'] }));
    await renderWithData(<PlacesScreen />, manyPlaces);
    expect(await screen.findByText(strings.age.failed('weather'))).toBeTruthy();
  });

  test('without places there is nothing to update', async () => {
    await renderWithData(<PlacesScreen />, { places: [], selectedPlaceId: null });
    expect(screen.queryByRole('button', { name: strings.places.refresh })).toBeNull();
  });
});

test('Canada is left out of names, and other countries are not', async () => {
  const portland = place('Portland, Maine, United States', 43);
  await renderWithData(<PlacesScreen />, { places: [ottawa, portland], selectedPlaceId: ottawa.id });
  expect(await screen.findByText('Ottawa, Ontario')).toBeTruthy();
  expect(screen.getByText('Portland, Maine, United States')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Remove Ottawa, Ontario' }));
  expect(screen.getByText('Remove Ottawa, Ontario?')).toBeTruthy();
});

test('each card has a strip in the colour of its result', async () => {
  await renderWithData(<PlacesScreen />, manyPlaces);
  await screen.findByText('Good until Sat 17:00');
  const colors = getLevelColors();
  const strip = (id: string) => StyleSheet.flatten(screen.getByTestId(`strip-${id}`).props.style).backgroundColor;
  expect([strip(soon.id), strip(windy.id)]).toEqual([colors.green.back, colors.red.back]);
});

test('a place without a usable forecast has no strip', async () => {
  getForecast.mockImplementation(async () => null);
  await renderWithData(<PlacesScreen />, manyPlaces);
  await screen.findAllByText(strings.places.noForecast);
  expect(screen.queryByTestId(/^strip-/)).toBeNull();
});

function Shown({ placeId }: { placeId: string }) {
  return <Text>{`shown ${useSelectedTime(placeId)[0]}`}</Text>;
}

test('the planner shows the longest flight window of each day, and a tap opens that time', async () => {
  getForecast.mockImplementation(async ({ name }: Place) => (name === 'Soon' ? null : makeForecast({
    startTime: '2027-01-02T05:00:00.000Z', hourCount: 336, change: (index) => (name === 'Windy' || index < 14 ? redHour : {}),
  })));
  await renderWithData(<SelectedTimeProvider><PlacesScreen /><Shown placeId={late.id} /></SelectedTimeProvider>, manyPlaces);
  await screen.findAllByTestId('place-name');
  await fireEvent.press(screen.getByRole('radio', { name: 'Planner' }));
  expect(screen.queryAllByTestId('place-name')).toEqual([]);
  expect(screen.getByText('2 Jan to 8 Jan')).toBeTruthy();
  expect(screen.getByLabelText('Windy, Sat 2 Jan, no flight window')).toBeTruthy();
  expect(screen.getByText(strings.places.noForecast)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Second week' }));
  expect(screen.getByText('9 Jan to 15 Jan')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'First week' }));
  await fireEvent.press(screen.getByLabelText(/^Late, Sat 2 Jan, Good, 14:00, /));
  expect(router.navigate).toHaveBeenCalledWith('/');
  expect(screen.getByText('shown 2027-01-02T19:00:00.000Z')).toBeTruthy();
  await waitFor(async () => expect((await loadData()).selectedPlaceId).toBe(late.id));
});
