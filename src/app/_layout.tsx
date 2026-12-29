import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SavedDataProvider } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { DisclaimerGate } from '../ui/DisclaimerGate';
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
  return (
    <SavedDataProvider>
      <WidgetUpdater />
      <StorageNotice>
        <DisclaimerGate>
          <Screens />
        </DisclaimerGate>
      </StorageNotice>
    </SavedDataProvider>
  );
}
