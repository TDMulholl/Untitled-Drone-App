import { act, screen, waitFor } from '@testing-library/react-native';
import { addEventListener, getInitialURL } from 'expo-linking';

import { Text } from 'react-native';

import { loadData } from '../../src/data/store';
import { refreshWidget } from '../../src/widget/backgroundRefresh';
import { SelectedTimeProvider, useSummaryRequest } from '../../src/ui/SelectedTime';
import { WidgetUpdater } from '../../src/widget/WidgetUpdater';
import { ottawa, renderWithData } from '../ui/helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('expo-linking', () => ({ addEventListener: jest.fn(), getInitialURL: jest.fn() }));
jest.mock('../../src/widget/backgroundRefresh', () => ({
  refreshWidget: jest.fn(async () => undefined), startWidgetRefresh: jest.fn(async () => undefined),
}));

const calgary = { id: '51.05,-114.07', name: 'Calgary', latitude: 51.05, longitude: -114.07 };
const places = [ottawa, calgary];
const link = `droneweather:///?place=${encodeURIComponent(calgary.id)}`;
const listen = addEventListener as unknown as jest.Mock;

beforeEach(() => {
  listen.mockReset().mockReturnValue({ remove: jest.fn() });
  (getInitialURL as jest.Mock).mockResolvedValue(null);
});

test('opening the app from the widget shows the widget place', async () => {
  (getInitialURL as jest.Mock).mockResolvedValue(link);
  await renderWithData(<WidgetUpdater />, { places });
  await waitFor(async () => expect((await loadData()).selectedPlaceId).toBe(calgary.id));
});

test('tapping the widget while the app is running does the same', async () => {
  await renderWithData(<WidgetUpdater />, { places });
  await waitFor(() => expect(listen).toHaveBeenCalled());
  await act(async () => listen.mock.lastCall?.[1]({ url: link }));
  await waitFor(async () => expect((await loadData()).selectedPlaceId).toBe(calgary.id));
});

test('a link to an unknown place changes nothing', async () => {
  (getInitialURL as jest.Mock).mockResolvedValue('droneweather:///?place=nowhere');
  await renderWithData(<WidgetUpdater />, { places });
  await waitFor(() => expect(refreshWidget).toHaveBeenCalled(), { timeout: 3000 });
  expect((await loadData()).selectedPlaceId).toBe(ottawa.id);
});

function Request() {
  const { isAsked } = useSummaryRequest(calgary.id);
  return <Text>{isAsked ? 'summary asked' : 'nothing asked'}</Text>;
}

test('a tap on the widget also asks for the summary, and an older link does not', async () => {
  await renderWithData(<SelectedTimeProvider><WidgetUpdater /><Request /></SelectedTimeProvider>, { places });
  await waitFor(() => expect(listen).toHaveBeenCalled());
  await act(async () => listen.mock.lastCall?.[1]({ url: link }));
  expect(screen.getByText('nothing asked')).toBeTruthy();
  await act(async () => listen.mock.lastCall?.[1]({ url: `${link}&summary=1` }));
  expect(screen.getByText('summary asked')).toBeTruthy();
});
