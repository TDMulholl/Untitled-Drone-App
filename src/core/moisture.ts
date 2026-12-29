import type { HourWeather } from './types';
import { windAt } from './wind';

export type FogRisk = 'none' | 'likely';
export type KeptAt = 'outside' | 'indoors' | 'car';

const FOG_WIND_MS = 10 / 3.6;
const INDOORS_C = 21;
const COOLED_CAR_C = 18;

// Checked against a year of airport reports. See docs/decisions/fog.md.
export function fogRisk(hour: HourWeather): FogRisk {
  const wind = windAt(hour.winds, 10);
  if (hour.tempC === null || hour.dewPointC === null || !wind) return 'none';
  if (hour.tempC - hour.dewPointC > 2 || wind.speedMs >= FOG_WIND_MS) return 'none';
  return hour.visibilityKm !== null && hour.visibilityKm < 1 ? 'likely' : 'none';
}

// Water forms on anything colder than the dew point of the air around it.
export function lensWarning(keptAt: KeptAt, tempC: number, dewPointC: number) {
  const droneTempC = keptAt === 'indoors' ? INDOORS_C : COOLED_CAR_C;
  return {
    fogsOutside: keptAt !== 'outside' && droneTempC <= dewPointC,
    fogsIndoors: tempC < 5,
  };
}
