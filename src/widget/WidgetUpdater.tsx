import { addEventListener, getInitialURL } from 'expo-linking';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSavedData } from '../data/SavedDataProvider';
import { useOpenSummary } from '../ui/SelectedTime';
import { refreshWidget, startWidgetRefresh } from './backgroundRefresh';

const WAIT_MS = 1000;

// Keeps the widgets in step with the app: after a change to the settings, and when the app is left.
// A tap on a widget opens the app on the widget's place, with the summary open.
export function WidgetUpdater() {
  const { saved, ready, update } = useSavedData();
  const openSummary = useOpenSummary();

  useEffect(() => {
    startWidgetRefresh().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const showPlace = (url: string | null) => {
      const link = url === null ? null : new URL(url).searchParams;
      const placeId = link?.get('place') ?? null;
      if (link === null || placeId === null) return;
      update((current) => (current.places.some(({ id }) => id === placeId) ? { ...current, selectedPlaceId: placeId } : current));
      if (link.has('summary')) openSummary(placeId);
    };
    void getInitialURL().then(showPlace);
    const listener = addEventListener('url', ({ url }) => showPlace(url));
    return () => listener.remove();
  }, [ready, update, openSummary]);

  useEffect(() => {
    if (!ready) return undefined;
    const refresh = () => void refreshWidget(saved).catch(() => undefined);
    // A short wait turns several quick changes into one update.
    const timer = setTimeout(refresh, WAIT_MS);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background') refresh();
    });
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, [saved, ready]);

  return null;
}
