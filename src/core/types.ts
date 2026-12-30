import type { Condition } from './condition';

// Units everywhere in the code: m/s, °C, m, km for visibility, mm for rain, UTC ISO time.

// 'none' means no data.
export type Level = 'green' | 'yellow' | 'red' | 'none';

export interface WindAtHeight {
  heightM: number; // above ground
  speedMs: number;
  directionDeg: number; // where the wind comes from
}

// How much warmer the air is than at the ground. Both temperatures come from the same weather model.
export interface AirDifference {
  heightM: number; // above ground
  differenceC: number;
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
  airDifferences?: AirDifference[]; // sorted by height, missing when there is no forecast for it
}

// The next hours in steps of 15 minutes, where there is a forecast that fine.
export interface QuarterWeather {
  time: string; // the start of the 15 minutes
  tempC: number | null;
  dewPointC: number | null;
  visibilityKm: number | null;
  gust10Ms: number | null;
  rainMm: number | null; // for an hour at this rate
  winds: WindAtHeight[]; // sorted by height, up to 80 m
}

export interface Forecast {
  placeId: string;
  fetchedAt: string;
  elevationM: number;
  timezone: string;
  hours: HourWeather[];
  quarters?: QuarterWeather[]; // missing in forecasts saved by an older version
}
