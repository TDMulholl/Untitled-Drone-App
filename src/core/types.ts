import type { Condition } from './condition';

// Units everywhere in the code: m/s, °C, m, km for visibility, mm for rain, UTC ISO time.

// 'none' means no data.
export type Level = 'green' | 'yellow' | 'red' | 'none';

export interface WindAtHeight {
  heightM: number; // above ground
  speedMs: number;
  directionDeg: number; // where the wind comes from
}

export interface HourWeather {
  time: string;
  tempC: number | null;
  dewPointC: number | null;
  rainChancePct: number | null;
  rainMm: number | null;
  cloudPct: number | null;
  visibilityKm: number | null;
  gust10Ms: number | null;
  condition: Condition | null; // null when unknown
  winds: WindAtHeight[]; // sorted by height
}

export interface Forecast {
  placeId: string;
  fetchedAt: string;
  elevationM: number;
  timezone: string;
  hours: HourWeather[];
}
