import type { LimitKey, LimitValues } from '../core/limits';
import { isLowerWorse } from '../core/limits';
import {
  formatTemperature, parseDistance, parseRain, parseTemperature, parseWind, toWindUnit, type UnitSettings,
} from '../core/units';
import { strings } from '../strings/en';
import { formatMeasure } from './describe';

const METRES_PER_MILE = 1609.344;
const MM_PER_INCH = 25.4;

// Shows a stored value as text to edit, without extra zeros.
const editable = (value: number, decimals = 1) => String(Number(value.toFixed(decimals)));

export interface FieldFormat {
  unit: string;
  show: (value: number) => string;
  read: (text: string) => number | null;
}

export const windField = (units: UnitSettings): FieldFormat => ({
  unit: strings.settings.unitLabels[units.wind],
  show: (value) => editable(toWindUnit(value, units.wind)),
  read: (text) => parseWind(text, units.wind),
});

export const temperatureField = (units: UnitSettings): FieldFormat => ({
  unit: strings.settings.unitLabels[units.temperature],
  show: (value) => editable(units.temperature === 'c' ? value : value * 1.8 + 32),
  read: (text) => parseTemperature(text, units.temperature),
});

// Distances are stored in metres.
export const distanceField = (units: UnitSettings): FieldFormat => ({
  unit: strings.settings.unitLabels[units.distance],
  show: (value) => editable(value / (units.distance === 'km' ? 1000 : METRES_PER_MILE), 2),
  read: (text) => parseDistance(text, units.distance),
});

const plainField = (unit: string): FieldFormat => ({ unit, show: (value) => editable(value), read: (text) => parseRain(text, 'mm') });

export function limitField(key: LimitKey, units: UnitSettings): FieldFormat {
  switch (key) {
    case 'wind':
    case 'gust':
      return windField(units);
    case 'tempLow':
    case 'tempHigh':
      return temperatureField(units);
    case 'visibility': {
      // Visibility is stored in kilometres.
      const { unit, show, read } = distanceField(units);
      return {
        unit,
        show: (value) => show(value * 1000),
        read: (text) => {
          const metres = read(text);
          return metres === null ? null : metres / 1000;
        },
      };
    }
    case 'rainAmount':
      return {
        unit: `${strings.settings.unitLabels[units.rain]}/h`,
        show: (value) => editable(units.rain === 'mm' ? value : value / MM_PER_INCH, 3),
        read: (text) => parseRain(text, units.rain),
      };
    case 'rainChance':
      return plainField('%');
    case 'kp':
    case 'satellites':
      return plainField(strings.measures[key]);
  }
}

// Red must be at least as bad as yellow.
export function isInOrder(key: LimitKey, { yellow, red }: LimitValues): boolean {
  if (red === null) return true;
  return isLowerWorse(key) ? red <= yellow : red >= yellow;
}

export function describeLimit(key: LimitKey, limit: LimitValues, units: UnitSettings): string {
  const yellow = formatMeasure(key, limit.yellow, units);
  return limit.red === null
    ? strings.settings.oneLimit(yellow)
    : strings.settings.bothLimits(yellow, formatMeasure(key, limit.red, units));
}

// Both numbers with the unit once, such as "20" and "35 km/h".
export function limitParts(key: LimitKey, limit: LimitValues, units: UnitSettings): [string, string | null] {
  if (limit.red === null) return [formatMeasure(key, limit.yellow, units), null];
  const red = formatMeasure(key, limit.red, units);
  const yellow = key === 'tempLow' || key === 'tempHigh'
    ? formatTemperature(limit.yellow, units.temperature)
    : formatMeasure(key, limit.yellow, units).replace(/ ?[^\d.,-].*$/, '');
  return [yellow, red];
}

// Such as "20 / 35 km/h".
export const describePair = (key: LimitKey, limit: LimitValues, units: UnitSettings) =>
  limitParts(key, limit, units).filter((part) => part !== null).join(' / ');
