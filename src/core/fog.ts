import type { HourWeather } from './types';
import { windAt } from './wind';

export type FogRisk = 'none' | 'likely';

const FOG_WIND_MS = 10 / 3.6;

// Checked against a year of airport reports. See docs/decisions/fog.md.
export function fogRisk(hour: HourWeather): FogRisk {
  const wind = windAt(hour.winds, 10);
  if (hour.tempC === null || hour.dewPointC === null || !wind) return 'none';
  if (hour.tempC - hour.dewPointC > 2 || wind.speedMs >= FOG_WIND_MS) return 'none';
  return hour.visibilityKm !== null && hour.visibilityKm < 1 ? 'likely' : 'none';
}
