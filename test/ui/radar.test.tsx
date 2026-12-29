import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import RadarScreen from '../../src/app/radar';
import { getPlaceForecast } from '../../src/data/forecastService';
import { fetchFrames, getImage } from '../../src/data/radar';
import { strings } from '../../src/strings/en';
import { MeasureSheet } from '../../src/ui/MeasureSheet';
import { makeForecast, renderWithData } from './helpers';

const mockSources = jest.fn();
jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, router: { push: jest.fn() } }));
jest.mock('@maplibre/maplibre-react-native', () => {
  const { View } = require('react-native');
  const ImageSource = (props: { id: string; url: string }) => { mockSources(props.id, props.url); return null; };
  return { Map: View, Camera: () => null, Marker: View, Layer: () => null, ImageSource };
});
jest.mock('../../src/data/forecastService', () => ({ getPlaceForecast: jest.fn() }));
jest.mock('../../src/data/radar', () => ({ ...jest.requireActual('../../src/data/radar'), fetchFrames: jest.fn(), getImage: jest.fn(), forgetOldImages: jest.fn() }));
jest.mock('expo-file-system', () => ({}));

const frames = ['17:00', '17:06', '17:12', '17:18'].map((clock, index) => ({ time: `2027-01-02T${clock}:00.000Z`, isProjection: index > 1 }));
const layerOf = (url: string) => new URL(url).searchParams.get('LAYERS');
const getFrames = fetchFrames as jest.Mock;
const loadImage = getImage as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  (getPlaceForecast as jest.Mock).mockImplementation(async () => makeForecast());
  getFrames.mockResolvedValue({ frames, newestIndex: 1 });
  loadImage.mockImplementation(async (url: string) => `file:///${new URL(url).searchParams.get('TIME') ?? layerOf(url)}`);
});
afterEach(() => jest.useRealTimers());

const shownImage = () => mockSources.mock.calls.filter(([id]) => id === 'radar').pop()?.[1];

test('the newest measured image shows first, and no other image is asked for', async () => {
  await renderWithData(<RadarScreen />);
  expect(await screen.findByText('12:06, measured')).toBeTruthy();
  expect(shownImage()).toBe('file:///2027-01-02T17:06:00Z');
  expect(loadImage.mock.calls.map(([url]) => layerOf(url)).sort()).toEqual(['RADAR_1KM_RRAI', 'RADAR_COVERAGE_RRAI.INV']);
});

test('picking a time loads the others, and says when it is a projection', async () => {
  await renderWithData(<RadarScreen />);
  await screen.findByText('12:06, measured');
  const bar = screen.getByTestId('radar-bar');
  await fireEvent(bar, 'layout', { nativeEvent: { layout: { width: 400, height: 32, x: 0, y: 0 } } });
  await fireEvent(bar, 'responderGrant', { nativeEvent: { locationX: 390 } });
  expect(screen.getByText('12:18, projection')).toBeTruthy();
  await waitFor(() => expect(shownImage()).toBe('file:///2027-01-02T17:18:00Z'));
});

test('play goes through the images, then starts again', async () => {
  await renderWithData(<RadarScreen />);
  await screen.findByText('12:06, measured');
  await fireEvent.press(screen.getByRole('button', { name: strings.radar.play }));
  for (const label of ['12:12, projection', '12:18, projection', '12:00, measured']) expect(await screen.findByText(label, {}, { timeout: 3000 })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: strings.radar.pause }));
  expect(screen.getByRole('button', { name: strings.radar.play })).toBeTruthy();
});

test('below zero, the snow images show first, and rain can be picked', async () => {
  (getPlaceForecast as jest.Mock).mockImplementation(async () => makeForecast({ change: () => ({ tempC: -5 }) }));
  await renderWithData(<RadarScreen />);
  await screen.findByText('12:06, measured');
  await waitFor(() => expect(getFrames).toHaveBeenLastCalledWith('snow'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Rain' }));
  await waitFor(() => expect(getFrames).toHaveBeenLastCalledWith('rain'));
});

test('without a connection the page says so, and tries again', async () => {
  getFrames.mockRejectedValue(new Error('offline'));
  await renderWithData(<RadarScreen />);
  expect(await screen.findByText(strings.radar.failed)).toBeTruthy();
  getFrames.mockResolvedValue({ frames, newestIndex: 1 });
  await fireEvent.press(screen.getByRole('button', { name: strings.retry }));
  expect(await screen.findByText('12:06, measured')).toBeTruthy();
});

test('the source and its licence are named, and the grey areas are explained', async () => {
  await renderWithData(<RadarScreen />);
  await act(async () => undefined);
  expect(await screen.findByText(strings.alerts.source)).toBeTruthy();
  expect(screen.getByText(strings.radar.note)).toBeTruthy();
});

test('the rain popups open the radar', async () => {
  const { assessments: [assessment], weather: { hours: [hour] } } = makeForecast();
  const close = jest.fn();
  await renderWithData(<MeasureSheet name="rainAmount" assessment={assessment} hour={hour} onClose={close} />);
  await fireEvent.press(await screen.findByRole('button', { name: strings.radar.open }));
  expect(close).toHaveBeenCalled();
  expect(router.push).toHaveBeenCalledWith('/radar');
});
