import type { DroneSpec } from '../../src/core/limits';
import type { HourWeather, WindAtHeight } from '../../src/core/types';

export function steadyWind(speedMs: number, directionDeg = 270): WindAtHeight[] {
  return [10, 80, 120, 200].map((heightM) => ({ heightM, speedMs, directionDeg }));
}

// A calm, clear hour. Tests change only the parts they care about.
export function makeHour(changes: Partial<HourWeather> = {}): HourWeather {
  return {
    time: '2027-01-02T17:00:00.000Z', tempC: 15, dewPointC: 5, rainChancePct: 0, rainMm: 0,
    cloudPct: 10, visibilityKm: 20, gust10Ms: 2, condition: 'dry', winds: steadyWind(2), ...changes,
  };
}

export const mini4Pro: DroneSpec = {
  id: 'dji-mini-4-pro', make: 'DJI', model: 'Mini 4 Pro', maxWindMs: 10.7, minTempC: -10, maxTempC: 40,
  normalSpeedMs: 12, sportSpeedMs: 16, flightTimeMin: 34, sourceUrl: 'https://www.dji.com/mini-4-pro/specs',
};
