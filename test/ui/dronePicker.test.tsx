import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import MakeScreen from '../../src/app/drone/make';
import ModelScreen from '../../src/app/drone/model';
import ReviewScreen from '../../src/app/drone/review';
import { defaultData } from '../../src/data/backup';
import { loadData } from '../../src/data/store';
import { strings } from '../../src/strings/en';
import { mini4Pro } from '../core/helpers';
import { renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), dismissAll: jest.fn() }, useLocalSearchParams: jest.fn(() => ({})), Stack: { Screen: () => null },
}));

const text = strings.dronePicker;
const params = useLocalSearchParams as jest.Mock;

beforeEach(() => jest.clearAllMocks());

test('common makes come first, then the custom choices', async () => {
  await renderWithData(<MakeScreen />);
  const labels = (await screen.findAllByRole('button')).map((button) => button.props.accessibilityLabel);
  expect(labels.slice(0, 11)).toEqual([
    'DJI', 'Autel', 'Potensic', 'HOVERAir', 'Holy Stone', 'Ruko', 'Parrot', 'Skydio', 'FIMI', 'Hubsan', 'Antigravity',
  ]);
  expect(labels.slice(-2)).toEqual(['Another brand', 'Homemade drone']);
});

test('search narrows the list, by make or model', async () => {
  await renderWithData(<MakeScreen />);
  await fireEvent.changeText(screen.getByLabelText(text.search), 'mini 4');
  await fireEvent.press(await screen.findByLabelText('DJI Mini 4 Pro'));
  expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/drone/review' }));
  await fireEvent.changeText(screen.getByLabelText(text.search), 'autel');
  expect(screen.queryByLabelText('DJI')).toBeNull();
  expect(screen.getByLabelText('Autel')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText(text.search), 'zzz');
  expect(screen.getByText(text.noMatch)).toBeTruthy();
  expect(screen.getByLabelText('Another brand')).toBeTruthy();
});

test('models of one make', async () => {
  params.mockReturnValue({ make: 'Parrot' });
  await renderWithData(<ModelScreen />);
  expect(await screen.findByLabelText('ANAFI Ai')).toBeTruthy();
  expect(screen.queryByLabelText('Mini 4 Pro')).toBeNull();
});

test('models are in alphabetical order, so a long list is easy to scan', async () => {
  params.mockReturnValue({ make: 'DJI' });
  await renderWithData(<ModelScreen />);
  await screen.findByLabelText('Mini 3 Pro');
  const labels = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel);
  expect(labels.slice(0, 3)).toEqual(['Air 2S', 'Air 3', 'Air 3S']);
  expect(labels.indexOf('Mini 3 Pro')).toBe(labels.indexOf('Mini 3') + 1);
});

test('a drone with unconfirmed numbers says so before it is used', async () => {
  params.mockReturnValue({ drone: JSON.stringify({ ...mini4Pro, isUnconfirmed: true }) });
  await renderWithData(<ReviewScreen />);
  expect(await screen.findByText(text.unconfirmed)).toBeTruthy();
  await screen.unmount();
  params.mockReturnValue({ drone: JSON.stringify(mini4Pro) });
  await renderWithData(<ReviewScreen />);
  await screen.findByText(text.apply);
  expect(screen.queryByText(text.unconfirmed)).toBeNull();
});

test('a homemade drone starts with careful numbers and can be named', async () => {
  params.mockReturnValue({ kind: 'homemade' });
  await renderWithData(<ModelScreen />);
  expect(screen.getByLabelText(text.maxWind('km/h')).props.value).toBe('28.8');
  await fireEvent.changeText(screen.getByLabelText(text.name), 'Big quad');
  await fireEvent.press(screen.getByText(text.next));
  const { params: sent } = (router.push as jest.Mock).mock.calls[0][0];
  expect(JSON.parse(sent.drone)).toMatchObject({ model: 'Big quad', minTempC: 0, maxTempC: 40 });
  expect(JSON.parse(sent.drone).maxWindMs).toBeCloseTo(8);
});

test.each([['0'], ['-3'], ['fast']])('a custom wind of %s is refused', async (typed) => {
  params.mockReturnValue({ kind: 'other' });
  await renderWithData(<ModelScreen />);
  await fireEvent.changeText(screen.getByLabelText(text.maxWind('km/h')), typed);
  await fireEvent.press(screen.getByText(text.next));
  expect(screen.getByText(text.badNumbers)).toBeTruthy();
  expect(router.push).not.toHaveBeenCalled();
});

test('the review ticks every change, and applying sets the drone', async () => {
  params.mockReturnValue({ drone: JSON.stringify(mini4Pro) });
  await renderWithData(<ReviewScreen />);
  const boxes = await screen.findAllByRole('checkbox');
  expect(boxes).toHaveLength(3);
  expect(boxes.every((box) => box.props.accessibilityState.checked)).toBe(true);
  expect(screen.getByText('Wind: 20 / 35 km/h to 22 / 29 km/h')).toBeTruthy();
  await fireEvent.press(screen.getByText(text.apply));
  await waitFor(async () => expect((await loadData()).settings).toMatchObject({ drone: mini4Pro, style: 'average', edits: {} }));
  // Back to the tab the picker was opened from.
  expect(router.dismissAll).toHaveBeenCalled();
});

test('an unticked limit keeps its value, with a warning when it is looser', async () => {
  params.mockReturnValue({ drone: JSON.stringify(mini4Pro) });
  await renderWithData(<ReviewScreen />);
  expect(screen.queryByText(text.looser)).toBeNull();
  await fireEvent.press((await screen.findAllByRole('checkbox'))[0]);
  expect(screen.getByText(text.looser)).toBeTruthy();
  await fireEvent.press(screen.getByText(text.apply));
  await waitFor(async () => expect((await loadData()).settings.edits.wind?.red).toBeCloseTo(35 / 3.6));
});

test('changing the style updates the review', async () => {
  params.mockReturnValue({ drone: JSON.stringify(mini4Pro) });
  await renderWithData(<ReviewScreen />, { settings: { ...defaultData.settings } });
  await fireEvent.press(await screen.findByLabelText('Cautious'));
  expect(screen.getByText('Wind: 20 / 35 km/h to 17 / 23 km/h')).toBeTruthy();
});
