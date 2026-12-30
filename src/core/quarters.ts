import { differenceAt } from './temperature';
import type { AirDifference, HourWeather, QuarterWeather, WindAtHeight } from './types';
import { blendWinds, windAt } from './wind';

// Steps of 15 minutes inside the hours of the forecast.
export const QUARTERS = 4;
export const QUARTER_MS = 15 * 60_000;
// The 15-minute forecast has winds up to here. Higher ones are always estimates between two hours.
export const HIGHEST_QUARTER_WIND_M = 80;

export interface WeatherAtQuarter {
  weather: HourWeather;
  isEstimate: boolean; // worked out from the hours around it, because there is no 15-minute forecast
}

const between = (from: number | null, to: number | null, share: number) =>
  (from === null || to === null ? null : from + (to - from) * share);

function windsBetween(from: WindAtHeight[], to: WindAtHeight[], share: number): WindAtHeight[] {
  return from.flatMap((wind) => {
    const later = windAt(to, wind.heightM);
    return later ? [{ ...blendWinds(wind, later, share), heightM: wind.heightM }] : [];
  });
}

const differencesBetween = (from: AirDifference[], to: AirDifference[], share: number): AirDifference[] =>
  from.map(({ heightM, differenceC }) => ({ heightM, differenceC: differenceC + (differenceAt(to, heightM) - differenceC) * share }));

// The weather 0 to 3 quarters into an hour.
export function quarterWeather(hours: HourWeather[], quarters: QuarterWeather[] | undefined, index: number, quarter: number): WeatherAtQuarter {
  const hour = hours[index];
  if (quarter === 0) return { weather: hour, isEstimate: false };
  const next = hours[index + 1] ?? hour;
  const share = quarter / QUARTERS;
  const time = new Date(Date.parse(hour.time) + quarter * QUARTER_MS).toISOString();
  // Gusts, rain and the kind of weather count for the whole hour, so they stay as they are.
  const estimate: HourWeather = {
    ...hour,
    time,
    tempC: between(hour.tempC, next.tempC, share),
    dewPointC: between(hour.dewPointC, next.dewPointC, share),
    cloudPct: between(hour.cloudPct, next.cloudPct, share),
    visibilityKm: between(hour.visibilityKm, next.visibilityKm, share),
    winds: windsBetween(hour.winds, next.winds, share),
    airDifferences: hour.airDifferences && next.airDifferences ? differencesBetween(hour.airDifferences, next.airDifferences, share) : hour.airDifferences,
  };
  const real = quarters?.find((candidate) => candidate.time === time);
  if (!real) return { weather: estimate, isEstimate: true };
  const highestM = real.winds[real.winds.length - 1]?.heightM ?? 0;
  return {
    isEstimate: false,
    weather: {
      ...estimate,
      tempC: real.tempC ?? estimate.tempC,
      dewPointC: real.dewPointC ?? estimate.dewPointC,
      visibilityKm: real.visibilityKm ?? estimate.visibilityKm,
      gust10Ms: real.gust10Ms ?? estimate.gust10Ms,
      rainMm: real.rainMm ?? estimate.rainMm,
      winds: [...real.winds, ...estimate.winds.filter(({ heightM }) => heightM > highestM)],
    },
  };
}
