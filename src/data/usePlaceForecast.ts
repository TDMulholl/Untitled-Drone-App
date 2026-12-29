import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getPlaceForecast, type PlaceForecast } from './forecastService';
import type { Place } from './placeSearch';
import { useSavedData } from './SavedDataProvider';

// Keeps the shown age and the current hour right while the app stays open.
const RECHECK_MS = 5 * 60_000;

interface Loaded {
  placeId: string;
  data: PlaceForecast | null;
}

export function usePlaceForecast(place: Place | null) {
  const { saved } = useSavedData();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Only the newest call may change the screen.
  const newestCall = useRef(0);

  const load = useCallback(async (force: boolean) => {
    if (!place) return;
    newestCall.current += 1;
    const call = newestCall.current;
    const data = await getPlaceForecast(place, saved, { force }).catch(() => null);
    if (call !== newestCall.current) return;
    setLoaded({ placeId: place.id, data });
    setRefreshing(false);
  }, [place, saved]);

  useEffect(() => {
    void load(false);
    const timer = setInterval(() => void load(false), RECHECK_MS);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load(false);
    });
    return () => {
      clearInterval(timer);
      listener.remove();
      newestCall.current += 1;
    };
  }, [load]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void load(true);
  }, [load]);
  const isThisPlace = loaded !== null && loaded.placeId === place?.id;
  return {
    data: isThisPlace ? loaded.data : null,
    // True until the first answer for this place arrives.
    loading: refreshing || (place !== null && !isThisPlace),
    refresh,
  };
}
