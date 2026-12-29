import type { HourWeather, WindAtHeight } from './types';

const LOWEST_FORECAST_HEIGHT_M = 10;
const LIGHT_WIND_MS = 3 / 3.6;
const COMPARED_HEIGHTS_M = [10, 30, 60, 100, 200, 500, 1000];
const COOLING_PER_METRE = 6.5 / 1000;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

// Mixes two winds by their east and north parts, because averaging angles fails around north.
function mixWinds(lower: WindAtHeight, upper: WindAtHeight, heightM: number): WindAtHeight {
  const upperShare = (heightM - lower.heightM) / (upper.heightM - lower.heightM);
  const mix = (part: (angle: number) => number) =>
    lower.speedMs * part(toRadians(lower.directionDeg)) * (1 - upperShare) +
    upper.speedMs * part(toRadians(upper.directionDeg)) * upperShare;
  const east = mix(Math.sin);
  const north = mix(Math.cos);
  const directionDeg = (toDegrees(Math.atan2(east, north)) + 360) % 360;
  return { heightM, speedMs: Math.hypot(east, north), directionDeg };
}

export function windAt(winds: WindAtHeight[], heightM: number): WindAtHeight | null {
  const lowest = winds[0];
  if (!lowest) return null;
  if (heightM <= lowest.heightM) {
    const usable = heightM === lowest.heightM || lowest.heightM <= LOWEST_FORECAST_HEIGHT_M;
    return usable ? { ...lowest, heightM } : null;
  }
  const upperIndex = winds.findIndex((wind) => wind.heightM >= heightM);
  if (upperIndex < 1) return null;
  return mixWinds(winds[upperIndex - 1], winds[upperIndex], heightM);
}

// Heights to compare with the flying height, which comes last. One that is almost the same is left out.
export function heightsUpTo(heightM: number): number[] {
  return [...COMPARED_HEIGHTS_M.filter((lower) => lower <= heightM * 0.8), heightM];
}

// An estimate: forecasts give gusts at 10 m only.
export function gustAt(hour: HourWeather, heightM: number): number | null {
  const lowWind = windAt(hour.winds, LOWEST_FORECAST_HEIGHT_M);
  const highWind = windAt(hour.winds, heightM);
  if (hour.gust10Ms === null || !lowWind || !highWind) return null;
  const ratio =
    lowWind.speedMs < LIGHT_WIND_MS ? 1 : Math.min(2, Math.max(1, hour.gust10Ms / lowWind.speedMs));
  return Math.max(hour.gust10Ms, highWind.speedMs * ratio);
}

export function temperatureAt(tempC: number, heightM: number): number {
  return tempC - heightM * COOLING_PER_METRE;
}
