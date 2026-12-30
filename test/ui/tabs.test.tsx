import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import TabsLayout from '../../src/app/(tabs)/_layout';
import { renderWithData } from './helpers';

const mockTabs = jest.fn();
jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('expo-router/js-tabs', () => {
  function Tabs(props: unknown) { mockTabs(props); return null; }
  Tabs.Screen = function Screen() { return null; };
  return { Tabs };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: jest.fn() }));

// The library makes the bar 49 high plus the navigation bar of the phone, and puts the buttons right above that bar.
test.each([0, 24, 48])('the buttons stay clear of a navigation bar of %i', async (bottom) => {
  (useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 0, left: 0, right: 0, bottom });
  await renderWithData(<TabsLayout />);
  const bar = StyleSheet.flatten(mockTabs.mock.lastCall?.[0].screenOptions.tabBarStyle);
  expect(bar.paddingBottom).toBe(bottom + 8);
  expect(bar.height).toBe(49 + bottom + 8);
});
