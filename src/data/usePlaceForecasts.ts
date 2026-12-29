import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getPlaceForecast, type PlaceForecast } from './forecastService';
import { useSavedData } from './SavedDataProvider';

const AT_ONCE = 3;

// Forecasts by place id. Null means none could be loaded, and a missing id is still loading.
export type PlaceForecasts = Record<string, PlaceForecast | null>;

export function usePlaceForecasts(): PlaceForecasts {
  const { saved } = useSavedData();
  const [forecasts, setForecasts] = useState<PlaceForecasts>({});

  useFocusEffect(useCallback(() => {
    let isActive = true;
    const waiting = [...saved.places];
    const loadNext = async () => {
      for (let place = waiting.shift(); place && isActive; place = waiting.shift()) {
        const { id } = place;
        const forecast = await getPlaceForecast(place, saved).catch(() => null);
        if (isActive) setForecasts((current) => ({ ...current, [id]: forecast }));
      }
    };
    for (let worker = 0; worker < AT_ONCE; worker += 1) void loadNext();
    return () => { isActive = false; };
  }, [saved]));

  return forecasts;
}
