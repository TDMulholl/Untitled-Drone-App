export type Severe = 'freezingRain' | 'thunderstorm';
export type Condition = 'dry' | 'rain' | 'snow' | Severe;

interface ConditionInput {
  code: number | null; // the weather code of the World Meteorological Organization
  capeJkg: number | null; // how unstable the air is
  rainMm: number | null;
  tempC: number | null;
}

const FREEZING_CODES = [56, 57, 66, 67];
const SNOW_CODES = [71, 73, 75, 77, 85, 86];
const FIRST_WET_CODE = 51;
const FIRST_STORM_CODE = 95;
// The forecast used for Canada never gives a storm code, so unstable air with rain counts as a storm.
// Checked against a year of airport reports. See docs/decisions/storms-and-ice.md.
const STORM_CAPE_JKG = 250;
const STORM_RAIN_MM = 0.5;

// Null means unknown.
export function readCondition({ code, capeJkg, rainMm, tempC }: ConditionInput): Condition | null {
  if (code === null) return null;
  const isStormy = capeJkg !== null && rainMm !== null && capeJkg >= STORM_CAPE_JKG && rainMm >= STORM_RAIN_MM;
  if (code >= FIRST_STORM_CODE || isStormy) return 'thunderstorm';
  if (FREEZING_CODES.includes(code)) return 'freezingRain';
  if (SNOW_CODES.includes(code)) return 'snow';
  if (code < FIRST_WET_CODE) return 'dry';
  return tempC !== null && tempC <= 0 ? 'freezingRain' : 'rain';
}

export const isSevere = (condition: Condition | null): condition is Severe => condition === 'freezingRain' || condition === 'thunderstorm';
