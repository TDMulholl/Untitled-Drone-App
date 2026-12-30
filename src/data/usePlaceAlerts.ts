import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getAlerts, type PlaceAlerts } from './alerts';
import type { Place } from './placeSearch';
import { RECHECK_MS } from './usePlaceForecast';

const NONE: PlaceAlerts = { alerts: [], hasFailed: false, checkedAt: null };

// The official alerts for one place, checked again while the app stays open.
export function usePlaceAlerts(place: Place): PlaceAlerts & { refresh: () => void } {
  const [loaded, setLoaded] = useState<{ placeId: string; result: PlaceAlerts } | null>(null);
  // Only the newest call may change the screen.
  const newestCall = useRef(0);

  const load = useCallback(async (force: boolean) => {
    newestCall.current += 1;
    const call = newestCall.current;
    const result = await getAlerts(place, { force }).catch(() => ({ alerts: [], hasFailed: true, checkedAt: null }));
    if (call === newestCall.current) setLoaded({ placeId: place.id, result });
  }, [place]);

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

  const refresh = useCallback(() => void load(true), [load]);
  return { ...(loaded?.placeId === place.id ? loaded.result : NONE), refresh };
}
