import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { strings } from '../../strings/en';
import { useColors } from '../../ui/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const icon = (name: IconName) => {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <MaterialCommunityIcons name={name} color={String(color)} size={size} />;
  }
  return TabIcon;
};

export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.card }, headerTintColor: colors.text,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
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
