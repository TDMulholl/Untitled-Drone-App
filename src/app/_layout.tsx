import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { clearReports } from '../data/reportFiles';
import { SavedDataProvider } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { DisclaimerGate } from '../ui/DisclaimerGate';
import { SelectedTimeProvider } from '../ui/SelectedTime';
import { StorageNotice } from '../ui/StorageNotice';
import { useTheme } from '../ui/theme';
import { WidgetUpdater } from '../widget/WidgetUpdater';

function Screens() {
  const { colors, isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.card }, headerTintColor: colors.text, contentStyle: { backgroundColor: colors.page },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: strings.appName }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => clearReports(), []);
  return (
    <SavedDataProvider>
      <SelectedTimeProvider>
        <WidgetUpdater />
        <StorageNotice>
          <DisclaimerGate>
            <Screens />
          </DisclaimerGate>
        </StorageNotice>
      </SelectedTimeProvider>
    </SavedDataProvider>
  );
}
