import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getPlaceForecast, type PlaceForecast } from './forecastService';
import type { Place } from './placeSearch';
import { useSavedData } from './SavedDataProvider';
import { RECHECK_MS } from './usePlaceForecast';

const AT_ONCE = 3;

// Forecasts by place id. Null means none could be loaded, and a missing id is still loading.
export type PlaceForecasts = Record<string, PlaceForecast | null>;

export function usePlaceForecasts(): { forecasts: PlaceForecasts; refreshing: boolean; refresh: () => void } {
  const { saved } = useSavedData();
  const [forecasts, setForecasts] = useState<PlaceForecasts>({});
  const [refreshing, setRefreshing] = useState(false);
  const refreshAll = useRef<() => void>(() => undefined);

  useFocusEffect(useCallback(() => {
    let isActive = true;
    const loadNext = async (waiting: Place[], force: boolean) => {
      for (let place = waiting.shift(); place && isActive; place = waiting.shift()) {
        const { id } = place;
        const show = (forecast: PlaceForecast | null) => {
          if (isActive) setForecasts((current) => ({ ...current, [id]: forecast }));
        };
        show(await getPlaceForecast(place, saved, { force, onProgress: show }).catch(() => null));
      }
    };
    const loadAll = async (force = false) => {
      const waiting = [...saved.places];
      await Promise.all(Array.from({ length: AT_ONCE }, () => loadNext(waiting, force)));
    };
    refreshAll.current = () => {
      setRefreshing(true);
      void loadAll(true).then(() => { if (isActive) setRefreshing(false); });
    };
    void loadAll();
    const timer = setInterval(() => void loadAll(), RECHECK_MS);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void loadAll();
    });
    return () => {
      isActive = false;
      setRefreshing(false);
      clearInterval(timer);
      listener.remove();
    };
  }, [saved]));

  const refresh = useCallback(() => refreshAll.current(), []);
  return { forecasts, refreshing, refresh };
}
