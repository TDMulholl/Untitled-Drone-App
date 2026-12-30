import type { HourWeather, WindAtHeight } from './types';

const LOWEST_FORECAST_HEIGHT_M = 10;
const LIGHT_WIND_MS = 3 / 3.6;
const COMPARED_HEIGHTS_M = [10, 30, 60, 100, 120, 150, 200, 300, 500, 750, 1000, 1500];

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

// Mixes two winds by their east and north parts, because averaging angles fails around north.
export function blendWinds(first: WindAtHeight, second: WindAtHeight, secondShare: number): Pick<WindAtHeight, 'speedMs' | 'directionDeg'> {
  const mix = (part: (angle: number) => number) =>
    first.speedMs * part(toRadians(first.directionDeg)) * (1 - secondShare) +
    second.speedMs * part(toRadians(second.directionDeg)) * secondShare;
  const east = mix(Math.sin);
  const north = mix(Math.cos);
  const directionDeg = (toDegrees(Math.atan2(east, north)) + 360) % 360;
  return { speedMs: Math.hypot(east, north), directionDeg };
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
  const [lower, upper] = [winds[upperIndex - 1], winds[upperIndex]];
  return { heightM, ...blendWinds(lower, upper, (heightM - lower.heightM) / (upper.heightM - lower.heightM)) };
}

const HEIGHTS_ABOVE = 3;

// Heights to compare with the flying height, from high to low. One that is almost the same is left out.
export function heightsAround(heightM: number): number[] {
  const above = COMPARED_HEIGHTS_M.filter((other) => other >= heightM * 1.2).slice(0, HEIGHTS_ABOVE);
  return [...COMPARED_HEIGHTS_M.filter((other) => other <= heightM * 0.8), heightM, ...above].reverse();
}

const HEIGHT_STEP_M = 5;
const HIGHEST_M = 1500;

// How high the steady wind stays good all the way from the ground. Null when it isn't good near the ground either.
// "isTop" says that no wind over the limit was found up to the highest height with a forecast.
export function highestGoodHeight(winds: WindAtHeight[], isGood: (speedMs: number) => boolean): { heightM: number; isTop: boolean } | null {
  let highest: number | null = null;
  for (let heightM = LOWEST_FORECAST_HEIGHT_M; heightM <= HIGHEST_M; heightM += HEIGHT_STEP_M) {
    const wind = windAt(winds, heightM);
    if (!wind) return highest === null ? null : { heightM: highest, isTop: true };
    if (!isGood(wind.speedMs)) return highest === null ? null : { heightM: highest, isTop: false };
    highest = heightM;
  }
  return { heightM: HIGHEST_M, isTop: true };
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
