import type { AirDifference, HourWeather } from './types';

const COOLING_PER_METRE = 6.5 / 1000; // the usual average, for heights without a forecast
const GROUND: AirDifference = { heightM: 2, differenceC: 0 }; // where forecasts give the temperature near the ground

type HourAir = Pick<HourWeather, 'tempC' | 'airDifferences'>;

// How much warmer the air is at a height than at the ground, from one weather model.
export function differenceAt(differences: AirDifference[] | undefined, heightM: number): number {
  if (!differences || differences.length === 0) return -heightM * COOLING_PER_METRE;
  const points = [GROUND, ...differences];
  const upperIndex = points.findIndex((point) => point.heightM >= heightM);
  if (upperIndex === 0) return 0;
  if (upperIndex === -1) {
    const highest = points[points.length - 1];
    return highest.differenceC - (heightM - highest.heightM) * COOLING_PER_METRE;
  }
  const [lower, upper] = [points[upperIndex - 1], points[upperIndex]];
  const share = (heightM - lower.heightM) / (upper.heightM - lower.heightM);
  return lower.differenceC + (upper.differenceC - lower.differenceC) * share;
}

export const temperatureAt = ({ tempC, airDifferences }: HourAir, heightM: number): number | null =>
  (tempC === null ? null : tempC + differenceAt(airDifferences, heightM));

// A drone takes off from the ground, so the colder of the two counts. In winter that is often the ground.
export function coldestTemperature(hour: HourAir, heightM: number): { tempC: number | null; isAtGround: boolean } {
  const above = temperatureAt(hour, heightM);
  const isAtGround = hour.tempC !== null && above !== null && hour.tempC < above;
  return { tempC: isAtGround ? hour.tempC : above, isAtGround };
}
