import { act, renderHook, waitFor } from '@testing-library/react-native';

import { getAlerts } from '../../src/data/alerts';
import type { Place } from '../../src/data/placeSearch';
import { usePlaceAlerts } from '../../src/data/usePlaceAlerts';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('../../src/data/alerts');
const getMock = getAlerts as jest.Mock;
const place = (id: string): Place => ({ id, name: id, latitude: 45, longitude: -75 });

test('alerts of the previous place are never shown', async () => {
  const answers: Record<string, (value: unknown) => void> = {};
  getMock.mockImplementation(({ id }) => new Promise((resolve) => { answers[id] = resolve; }));
  const [first, second] = [place('first'), place('second')];
  const { result, rerender } = await renderHook(({ shown }: { shown: Place }) => usePlaceAlerts(shown), { initialProps: { shown: first } });
  await act(async () => answers.first({ alerts: ['one'], hasFailed: false }));
  await waitFor(() => expect(result.current.alerts).toEqual(['one']));
  await rerender({ shown: second });
  expect(result.current).toMatchObject({ alerts: [], hasFailed: false });
});

test('refresh asks again', async () => {
  getMock.mockResolvedValue({ alerts: [], hasFailed: false });
  const only = place('only');
  const { result } = await renderHook(() => usePlaceAlerts(only));
  await act(async () => result.current.refresh());
  expect(getMock).toHaveBeenLastCalledWith(only, { force: true });
});
