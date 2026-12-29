import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useSavedData } from '../../src/data/SavedDataProvider';
import { strings } from '../../src/strings/en';
import { StorageNotice } from '../../src/ui/StorageNotice';
import fakeStorage from '../data/fakeStorage';
import { renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

function Probe() {
  const { ready, update } = useSavedData();
  return <Text onPress={() => update((current) => ({ ...current, theme: 'dark' }))}>{ready ? 'ready' : 'waiting'}</Text>;
}

afterEach(() => jest.restoreAllMocks());

test('a failed read says so and can be tried again', async () => {
  const read = jest.spyOn(fakeStorage, 'getItem').mockRejectedValue(new Error('broken'));
  await renderWithData(<StorageNotice><Probe /></StorageNotice>);
  expect(await screen.findByText(strings.storage.loadFailed)).toBeTruthy();
  expect(screen.queryByText('ready')).toBeNull();
  read.mockRestore();
  await fireEvent.press(screen.getByRole('button', { name: strings.retry }));
  expect(await screen.findByText('ready')).toBeTruthy();
});

test('a failed save says so, and the notice goes after a save that works', async () => {
  await renderWithData(<StorageNotice><Probe /></StorageNotice>);
  const probe = await screen.findByText('ready');
  const save = jest.spyOn(fakeStorage, 'setItem').mockRejectedValue(new Error('disk full'));
  await fireEvent.press(probe);
  expect(await screen.findByText(strings.storage.saveFailed)).toBeTruthy();
  save.mockRestore();
  await fireEvent.press(probe);
  expect(screen.queryByText(strings.storage.saveFailed)).toBeNull();
});
