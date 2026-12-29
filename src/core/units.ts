export type WindUnit = 'kmh' | 'ms' | 'mph' | 'kn';
export type TemperatureUnit = 'c' | 'f';
export type DistanceUnit = 'km' | 'mi';
export type HeightUnit = 'm' | 'ft';
export type RainUnit = 'mm' | 'in';

export interface UnitSettings {
  wind: WindUnit;
  temperature: TemperatureUnit;
  distance: DistanceUnit;
  height: HeightUnit;
  rain: RainUnit;
}

export const METRES_PER_FOOT = 0.3048;
const METRES_PER_MILE = 1609.344;
const MM_PER_INCH = 25.4;

// How many of each unit make one m/s.
const windFactors: Record<WindUnit, number> = { kmh: 3.6, ms: 1, mph: 3600 / METRES_PER_MILE, kn: 3600 / 1852 };
const windLabels: Record<WindUnit, string> = { kmh: 'km/h', ms: 'm/s', mph: 'mph', kn: 'kn' };

// Rounds, adds thousands commas, and never shows "-0".
function showNumber(value: number, decimals = 0): string {
  const text = value.toFixed(decimals);
  const [whole, fraction] = (Number(text) === 0 ? text.replace('-', '') : text).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  return fraction ? `${grouped}.${fraction}` : grouped;
}

export const toWindUnit = (speedMs: number, unit: WindUnit) => speedMs * windFactors[unit];

export function formatWind(speedMs: number, unit: WindUnit): string {
  return `${showNumber(toWindUnit(speedMs, unit), unit === 'ms' ? 1 : 0)} ${windLabels[unit]}`;
}

export function formatTemperature(tempC: number, unit: TemperatureUnit): string {
  return unit === 'c' ? `${showNumber(tempC)}°C` : `${showNumber(tempC * 1.8 + 32)}°F`;
}

export function formatHeight(heightM: number, unit: HeightUnit): string {
  return unit === 'm' ? `${showNumber(heightM)} m` : `${showNumber(heightM / METRES_PER_FOOT)} ft`;
}

export function formatDistance(distanceM: number, unit: DistanceUnit): string {
  if (unit === 'mi') return `${showNumber(distanceM / METRES_PER_MILE, 1)} mi`;
  return distanceM < 1000 ? `${showNumber(distanceM)} m` : `${showNumber(distanceM / 1000, 1)} km`;
}

export function formatRain(rainMm: number, unit: RainUnit): string {
  return unit === 'mm' ? `${showNumber(rainMm, 1)} mm` : `${showNumber(rainMm / MM_PER_INCH, 3)} in`;
}

// Accepts "1,500" as a thousands comma and "0,5" as a decimal comma.
function readNumber(text: string): number | null {
  const trimmed = text.trim();
  const plain = /^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(trimmed)
    ? trimmed.replace(/,/g, '')
    : trimmed.replace(',', '.');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null;
}

function readAs(text: string, convert: (value: number) => number): number | null {
  const value = readNumber(text);
  return value === null ? null : convert(value);
}

export function parseWind(text: string, unit: WindUnit): number | null {
  return readAs(text, (value) => value / windFactors[unit]);
}

export function parseTemperature(text: string, unit: TemperatureUnit): number | null {
  return readAs(text, (value) => (unit === 'c' ? value : (value - 32) / 1.8));
}

export function parseHeight(text: string, unit: HeightUnit): number | null {
  return readAs(text, (value) => (unit === 'm' ? value : value * METRES_PER_FOOT));
}

// Reads kilometres or miles.
export function parseDistance(text: string, unit: DistanceUnit): number | null {
  return readAs(text, (value) => value * (unit === 'km' ? 1000 : METRES_PER_MILE));
}

export function parseRain(text: string, unit: RainUnit): number | null {
  return readAs(text, (value) => (unit === 'mm' ? value : value * MM_PER_INCH));
}
