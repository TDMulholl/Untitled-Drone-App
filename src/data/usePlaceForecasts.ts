import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

import { getPlaceForecast, type PlaceForecast } from './forecastService';
import type { Place } from './placeSearch';
import { useSavedData } from './SavedDataProvider';
import { RECHECK_MS } from './usePlaceForecast';

const AT_ONCE = 3;

// Forecasts by place id. Null means none could be loaded, and a missing id is still loading.
export type PlaceForecasts = Record<string, PlaceForecast | null>;

export function usePlaceForecasts(): PlaceForecasts {
  const { saved } = useSavedData();
  const [forecasts, setForecasts] = useState<PlaceForecasts>({});

  useFocusEffect(useCallback(() => {
    let isActive = true;
    const loadNext = async (waiting: Place[]) => {
      for (let place = waiting.shift(); place && isActive; place = waiting.shift()) {
        const { id } = place;
        const show = (forecast: PlaceForecast | null) => {
          if (isActive) setForecasts((current) => ({ ...current, [id]: forecast }));
        };
        show(await getPlaceForecast(place, saved, { onProgress: show }).catch(() => null));
      }
    };
    const loadAll = () => {
      const waiting = [...saved.places];
      for (let worker = 0; worker < AT_ONCE; worker += 1) void loadNext(waiting);
    };
    loadAll();
    const timer = setInterval(loadAll, RECHECK_MS);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadAll();
    });
    return () => {
      isActive = false;
      clearInterval(timer);
      listener.remove();
    };
  }, [saved]));

  return forecasts;
}
