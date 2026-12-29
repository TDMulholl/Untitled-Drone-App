import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { getPlaceForecast } from '../../src/data/forecastService';
import type { Place } from '../../src/data/placeSearch';
import { SavedDataProvider } from '../../src/data/SavedDataProvider';
import { usePlaceForecast } from '../../src/data/usePlaceForecast';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('../../src/data/forecastService');

const getForecast = getPlaceForecast as jest.Mock;
const wrapper = ({ children }: { children: ReactNode }) => <SavedDataProvider>{children}</SavedDataProvider>;
const place = (id: string) => ({ id, name: id, latitude: 1, longitude: 1 });

test('an answer for the previous place is never shown', async () => {
  const answers: Record<string, (value: unknown) => void> = {};
  getForecast.mockImplementation(({ id }) => new Promise((resolve) => { answers[id] = resolve; }));
  const first = place('first');
  const second = place('second');
  const { result, rerender } = await renderHook(({ shown }: { shown: Place }) => usePlaceForecast(shown), { wrapper, initialProps: { shown: first } });
  expect(result.current).toMatchObject({ data: null, loading: true });
  await rerender({ shown: second });
  await act(async () => { answers.second({ name: 'second' }); answers.first({ name: 'first' }); });
  await waitFor(() => expect(result.current).toMatchObject({ data: { name: 'second' }, loading: false }));
});

test('no forecast at all ends the loading state', async () => {
  getForecast.mockResolvedValue(null);
  const only = place('only');
  const { result } = await renderHook(() => usePlaceForecast(only), { wrapper });
  await waitFor(() => expect(result.current).toMatchObject({ data: null, loading: false }));
});

test('an early copy is shown while the rest is loading', async () => {
  let finish = (_value: unknown) => undefined as void;
  getForecast.mockImplementation((_place, _saved, { onProgress }) => {
    onProgress({ name: 'saved copy' });
    return new Promise((resolve) => { finish = resolve; });
  });
  const only = place('early');
  const { result } = await renderHook(() => usePlaceForecast(only), { wrapper });
  await waitFor(() => expect(result.current).toMatchObject({ data: { name: 'saved copy' }, loading: true }));
  await act(async () => finish({ name: 'new' }));
  expect(result.current).toMatchObject({ data: { name: 'new' }, loading: false });
});
