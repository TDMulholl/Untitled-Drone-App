import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { strings } from '../../strings/en';
import { useColors } from '../../ui/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const BAR_HEIGHT = 49; // the usual height of the library
const BAR_SPACE = 8; // keeps the buttons off the navigation bar of the phone

const icon = (name: IconName) => {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <MaterialCommunityIcons name={name} color={String(color)} size={size} />;
  }
  return TabIcon;
};

export default function TabsLayout() {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.card }, headerTintColor: colors.text,
        tabBarStyle: {
          backgroundColor: colors.card, borderTopColor: colors.border, height: BAR_HEIGHT + bottom + BAR_SPACE, paddingBottom: bottom + BAR_SPACE,
        },
        tabBarActiveTintColor: colors.accent, tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen name="index" options={{ headerShown: false, title: strings.tabs.main, tabBarIcon: icon('quadcopter') }} />
      <Tabs.Screen name="forecast" options={{ title: strings.tabs.forecast, tabBarIcon: icon('calendar-clock') }} />
      <Tabs.Screen name="places" options={{ title: strings.tabs.places, tabBarIcon: icon('map-marker-multiple') }} />
      <Tabs.Screen name="settings" options={{ title: strings.tabs.settings, tabBarIcon: icon('cog') }} />
    </Tabs>
  );
}
