import { z } from 'zod';

import { defaultSettings, type Settings } from '../core/assess';
import { limitKeys } from '../core/limits';
import type { KeptAt } from '../core/moisture';
import type { UnitSettings } from '../core/units';
import type { Place } from './placeSearch';

export type Theme = 'system' | 'light' | 'dark';

export interface SavedData {
  version: 1;
  places: Place[];
  selectedPlaceId: string | null;
  widgetPlaceId: string | null;
  settings: Settings;
  units: UnitSettings;
  theme: Theme;
  keptAt: KeptAt;
  disclaimerAcceptedAt: string | null;
}

export type ImportResult =
  | { ok: true; data: SavedData }
  | { ok: false; reason: 'notAFile' | 'newerVersion' | 'invalid' };

export const MIN_HEIGHT_M = 10;
export const MAX_HEIGHT_M = 1500;
export const MAX_DISTANCE_M = 20_000;

export const defaultData: SavedData = {
  version: 1,
  places: [],
  selectedPlaceId: null,
  widgetPlaceId: null,
  settings: defaultSettings,
  units: { wind: 'kmh', temperature: 'c', distance: 'km', height: 'm', rain: 'mm' },
  theme: 'system',
  keptAt: 'outside',
  disclaimerAcceptedAt: null,
};

export const droneSchema = z.object({
  id: z.string(),
  make: z.string(),
  model: z.string(),
  maxWindMs: z.number().positive().max(50),
  minTempC: z.number().min(-60).max(60),
  maxTempC: z.number().min(-60).max(80),
  normalSpeedMs: z.number().positive().max(100),
  normalSpeedEstimated: z.boolean().optional(),
  sportSpeedMs: z.number().positive().max(100),
  flightTimeMin: z.number().positive().max(600),
  sourceUrl: z.string().nullable(),
});

const limitSchema = z.object({ yellow: z.number(), red: z.number().nullable() });

const savedDataSchema: z.ZodType<SavedData> = z.object({
  version: z.literal(1),
  places: z.array(z.object({
    id: z.string(),
    name: z.string(),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })),
  selectedPlaceId: z.string().nullable(),
  widgetPlaceId: z.string().nullable(),
  settings: z.object({
    drone: droneSchema.nullable(),
    style: z.enum(['cautious', 'average', 'confident']),
    purpose: z.enum(['general', 'photo', 'mapping', 'inspection', 'fpv']),
    edits: z.partialRecord(z.enum(limitKeys as [string, ...string[]]), limitSchema),
    heightM: z.number().min(MIN_HEIGHT_M).max(MAX_HEIGHT_M),
    distanceM: z.number().positive().max(MAX_DISTANCE_M),
    daylightOnly: z.boolean(),
  }),
  units: z.object({
    wind: z.enum(['kmh', 'ms', 'mph', 'kn']),
    temperature: z.enum(['c', 'f']),
    distance: z.enum(['km', 'mi']),
    height: z.enum(['m', 'ft']),
    rain: z.enum(['mm', 'in']),
  }),
  theme: z.enum(['system', 'light', 'dark']),
  keptAt: z.enum(['outside', 'indoors', 'car']),
  disclaimerAcceptedAt: z.string().nullable(),
});

export function exportData(data: SavedData): string {
  return JSON.stringify(data, null, 2);
}

// Checks a whole file before anything is replaced.
export function readImport(text: string): ImportResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'notAFile' };
  }
  const version = z.object({ version: z.number() }).safeParse(json);
  if (version.success && version.data.version > 1) return { ok: false, reason: 'newerVersion' };
  const result = savedDataSchema.safeParse(json);
  if (!result.success) return { ok: false, reason: 'invalid' };
  const { data } = result;
  const keepKnown = (id: string | null) => (data.places.some((place) => place.id === id) ? id : null);
  return {
    ok: true,
    data: { ...data, selectedPlaceId: keepKnown(data.selectedPlaceId), widgetPlaceId: keepKnown(data.widgetPlaceId) },
  };
}
