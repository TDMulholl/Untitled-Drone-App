import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { getDocumentAsync } from 'expo-document-picker';
import { router } from 'expo-router';
import { shareAsync } from 'expo-sharing';

import SettingsScreen from '../../src/app/(tabs)/settings';
import { defaultData, exportData, readImport, type SavedData } from '../../src/data/backup';
import { loadData } from '../../src/data/store';
import { strings } from '../../src/strings/en';
import { mini4Pro } from '../core/helpers';
import { renderWithData } from './helpers';

const mockFiles: Record<string, string> = {};
jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: class {
    uri: string;
    constructor(...parts: string[]) { this.uri = parts.join('/'); }
    create() { mockFiles[this.uri] = ''; }
    write(content: string) { mockFiles[this.uri] = content; }
    async text() { return mockFiles[this.uri]; }
  },
}));

const text = strings.settings;
const withDrone = (changes: Partial<SavedData['settings']> = {}): Partial<SavedData> => ({
  settings: { ...defaultData.settings, drone: mini4Pro, ...changes },
});

async function show(saved: Partial<SavedData> = {}) {
  await renderWithData(<SettingsScreen />, saved);
  await screen.findByLabelText(text.height);
}

const isChosen = (label: string) => screen.getByLabelText(label).props.accessibilityState.checked;

beforeEach(() => jest.clearAllMocks());

test('new users get Average, General flying and 122 m', async () => {
  await show();
  expect(isChosen('Average')).toBe(true);
  expect(isChosen('General flying')).toBe(true);
  expect(screen.getByLabelText(text.height).props.value).toBe('122');
});

test('each limit says where it comes from', async () => {
  await show(withDrone({ purpose: 'photo', edits: { kp: { yellow: 5, red: null } } }));
  expect(within(screen.getByTestId('limit-gust')).getByText('from Photo and video')).toBeTruthy();
  expect(within(screen.getByTestId('limit-wind')).getByText(text.fromDrone)).toBeTruthy();
  expect(within(screen.getByTestId('limit-satellites')).getByText(text.fromGeneral)).toBeTruthy();
  expect(within(screen.getByTestId('limit-kp')).getByText(text.fromEdit)).toBeTruthy();
});

test('a limit can be changed and reset', async () => {
  await show();
  await fireEvent.press(screen.getByText('Change Gusts'));
  await fireEvent.changeText(screen.getByLabelText('Caution (km/h)'), '18');
  await fireEvent.changeText(screen.getByLabelText('Over limit (km/h)'), '36');
  await fireEvent.press(screen.getByText('Save'));
  expect(screen.getByText('Caution 18 km/h, over limit 36 km/h')).toBeTruthy();
  await waitFor(async () => expect((await loadData()).settings.edits.gust?.red).toBeCloseTo(10));
  await fireEvent.press(screen.getByText('Reset Gusts'));
  expect(screen.getByText('Caution 28 km/h, over limit 40 km/h')).toBeTruthy();
  await waitFor(async () => expect((await loadData()).settings.edits).toEqual({}));
});

test('limits in the wrong order are refused', async () => {
  await show();
  await fireEvent.press(screen.getByText('Change Lowest visibility'));
  await fireEvent.changeText(screen.getByLabelText('Caution (km)'), '3');
  await fireEvent.press(screen.getByText('Save'));
  expect(screen.getByText(text.badOrder)).toBeTruthy();
  expect((await loadData()).settings.edits).toEqual({});
});

test('available times can be added, changed and removed', async () => {
  await show();
  await fireEvent.press(screen.getByText(text.addTimes));
  await waitFor(async () => expect((await loadData()).settings.availableTimes).toEqual([{ days: [6, 0], from: 9, to: 17 }]));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Fri' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Sun' }));
  await fireEvent.press(screen.getByLabelText('Start later'));
  await fireEvent.press(screen.getByLabelText('End later'));
  expect(screen.getByText('10:00')).toBeTruthy();
  expect(screen.getByText('18:00')).toBeTruthy();
  await waitFor(async () => expect((await loadData()).settings.availableTimes).toEqual([{ days: [6, 5], from: 10, to: 18 }]));
  await fireEvent.press(screen.getByText(text.removeTimes));
  await waitFor(async () => expect((await loadData()).settings.availableTimes).toEqual([]));
});

test('the end of an available time stays after its start', async () => {
  await show({ settings: { ...defaultData.settings, availableTimes: [{ days: [1], from: 0, to: 1 }] } });
  for (const name of ['Start earlier', 'Start later', 'End earlier']) {
    expect(screen.getByLabelText(name).props.accessibilityState.disabled).toBe(true);
  }
  expect(screen.getByLabelText('End later').props.accessibilityState.disabled).toBe(false);
});

test.each([['10', 10], ['1500', 1500], ['1,500', 1500]])('height accepts %s', async (typed, expected) => {
  await show();
  await fireEvent.changeText(screen.getByLabelText(text.height), typed);
  await fireEvent.press(screen.getByLabelText(`${text.set} ${text.height}`));
  await waitFor(async () => expect((await loadData()).settings.heightM).toBe(expected));
});

test('400 ft is 121.92 m, with no legal note', async () => {
  await show({ units: { ...defaultData.units, height: 'ft' } });
  await fireEvent.changeText(screen.getByLabelText(text.height), '400');
  await fireEvent.press(screen.getByLabelText(`${text.set} ${text.height}`));
  await waitFor(async () => expect((await loadData()).settings.heightM).toBeCloseTo(121.92));
  expect(screen.queryByText(strings.now.legalNote)).toBeNull();
});

test.each(['1600', '5', 'high'])('height %s is refused', async (typed) => {
  await show();
  await fireEvent.changeText(screen.getByLabelText(text.height), typed);
  await fireEvent.press(screen.getByLabelText(`${text.set} ${text.height}`));
  expect(screen.getByText('Enter a height from 10 m to 1,500 m.')).toBeTruthy();
  expect((await loadData()).settings.heightM).toBe(122);
});

test('the info button shows the legal height', async () => {
  await show();
  await fireEvent.press(screen.getByText(text.heightInfo));
  expect(screen.getByText(strings.now.legalNote)).toBeTruthy();
});

test('the slider gives most of its length to legal heights', async () => {
  await show();
  const slider = screen.getByTestId('height-slider');
  await fireEvent(slider, 'slidingComplete', slider.props.maximumValue / 2);
  await waitFor(async () => expect((await loadData()).settings.heightM).toBeLessThan(122));
  await fireEvent(slider, 'slidingComplete', slider.props.maximumValue);
  await waitFor(async () => expect((await loadData()).settings.heightM).toBe(1500));
});

test('a drone whose numbers changed gets a notice, not a silent change', async () => {
  await show(withDrone({ drone: { ...mini4Pro, maxWindMs: 9 } }));
  expect(await screen.findByText(text.newNumbers)).toBeTruthy();
  expect((await loadData()).settings.drone?.maxWindMs).toBe(9);
  await fireEvent.press(screen.getByText(text.reviewNumbers));
  expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/drone/review' }));
});

async function pickFile(content: string) {
  mockFiles['picked.json'] = content;
  (getDocumentAsync as jest.Mock).mockResolvedValue({ canceled: false, assets: [{ uri: 'picked.json' }] });
  await fireEvent.press(screen.getByText(text.import));
}

test('import shows what will be replaced, and Cancel changes nothing', async () => {
  await show();
  const before = await loadData();
  await pickFile(exportData({ ...defaultData, theme: 'dark', settings: { ...defaultData.settings, drone: mini4Pro } }));
  expect(await screen.findByText('The file has 0 places and this drone: DJI Mini 4 Pro.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Cancel'));
  expect(await loadData()).toEqual(before);
  expect(screen.queryByText(text.importTitle)).toBeNull();
});

test('import replaces settings but keeps the accepted disclaimer', async () => {
  await show({ disclaimerAcceptedAt: '2026-12-29T00:00:00.000Z' });
  await pickFile(exportData({ ...defaultData, theme: 'dark', disclaimerAcceptedAt: null }));
  await fireEvent.press(await screen.findByText('Replace'));
  await waitFor(async () => expect(await loadData()).toMatchObject({ theme: 'dark', disclaimerAcceptedAt: '2026-12-29T00:00:00.000Z' }));
});

test('a file from a newer app is explained', async () => {
  await show();
  await pickFile('{"version":2}');
  expect(await screen.findByText(text.importErrors.newerVersion)).toBeTruthy();
});

test('export shares a readable file', async () => {
  await show(withDrone());
  await fireEvent.press(screen.getByText(text.export));
  await waitFor(() => expect(shareAsync).toHaveBeenCalled());
  const [uri] = (shareAsync as jest.Mock).mock.calls[0];
  expect(readImport(mockFiles[uri])).toMatchObject({ ok: true, data: { settings: { drone: mini4Pro } } });
});

test('one saved place can be shown on the widget', async () => {
  await renderWithData(<SettingsScreen />);
  await fireEvent.press(await screen.findByRole('radio', { name: 'Ottawa, Ontario, Canada' }));
  await waitFor(async () => expect((await loadData()).widgetPlaceId).toBe('45.421,-75.691'));
});

test('changing the unit closes an open limit, so a number never changes its meaning', async () => {
  await renderWithData(<SettingsScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: text.edit(text.names.wind) }));
  await fireEvent.changeText(screen.getByLabelText(text.height), '300');
  await fireEvent.press(screen.getByRole('radio', { name: text.unitLabels.ms }));
  await fireEvent.press(screen.getByRole('radio', { name: text.unitLabels.ft }));
  expect(screen.queryByLabelText(text.yellowField(text.unitLabels.kmh))).toBeNull();
  expect(screen.queryByLabelText(text.yellowField(text.unitLabels.ms))).toBeNull();
  expect(screen.getByLabelText(text.height).props.value).toBe('400');
});
