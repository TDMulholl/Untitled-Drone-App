import { z } from 'zod';

import { defaultSettings, type Settings } from '../core/assess';
import { limitKeys, type LimitKey } from '../core/limits';
import type { RecentDrone } from '../core/recentDrones';
import type { OwnColors } from '../core/resultColors';
import type { UnitSettings } from '../core/units';
import type { Place } from './placeSearch';

export type Theme = 'system' | 'light' | 'dark';

export interface Accessibility {
  showMarks: boolean; // adds ! and !! to the colours
  colourblind: boolean; // goes before resultColors
}

export interface SavedData {
  version: 1;
  places: Place[];
  selectedPlaceId: string | null;
  widgetPlaceId: string | null;
  settings: Settings;
  recentDrones: RecentDrone[]; // the ones before the drone in use, newest first
  reportName: string; // the pilot or business on shared reports, or empty
  units: UnitSettings;
  theme: Theme;
  accessibility: Accessibility;
  resultColors: string; // the name of a ready-made theme or the id of own colours
  ownColors: OwnColors[];
  disclaimerAcceptedAt: string | null;
}

export type ImportResult =
  | { ok: true; data: SavedData }
  | { ok: false; reason: 'notAFile' | 'newerVersion' | 'invalid' };

export const MIN_HEIGHT_M = 10;
export const MAX_HEIGHT_M = 1500;
export const MIN_SHORTEST_MINUTES = 15;
export const MAX_SHORTEST_MINUTES = 120;
export const MAX_NAME_LENGTH = 60;
export const MAX_COLORS_NAME_LENGTH = 24;

export const defaultData: SavedData = {
  version: 1,
  places: [],
  selectedPlaceId: null,
  widgetPlaceId: null,
  settings: defaultSettings,
  recentDrones: [],
  reportName: '',
  units: { wind: 'kmh', temperature: 'c', distance: 'km', height: 'm', rain: 'mm' },
  theme: 'system',
  accessibility: { showMarks: false, colourblind: false },
  resultColors: 'standard',
  ownColors: [],
  disclaimerAcceptedAt: null,
};

export const droneSchema = z.object({
  id: z.string(),
  make: z.string(),
  model: z.string(),
  maxWindMs: z.number().positive().max(50),
  minTempC: z.number().min(-60).max(60),
  maxTempC: z.number().min(-60).max(80),
  normalSpeedMs: z.number().positive().max(100).optional(),
  normalSpeedEstimated: z.boolean().optional(),
  sportSpeedMs: z.number().positive().max(100).optional(),
  flightTimeMin: z.number().positive().max(600).optional(),
  isUnconfirmed: z.boolean().optional(),
  sourceUrl: z.string().nullable(),
});

const limitSchema = z.object({ yellow: z.number(), red: z.number().nullable() });
const editsSchema = z.partialRecord(z.enum(limitKeys as [string, ...string[]]), limitSchema);

const colorSchema = z.string().regex(/^#[0-9A-F]{6}$/);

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
    edits: editsSchema,
    // Older files don't have the fields with a default.
    limitsOff: z.array(z.enum(limitKeys as [LimitKey, ...LimitKey[]])).default([]),
    heightM: z.number().min(MIN_HEIGHT_M).max(MAX_HEIGHT_M),
    daylightOnly: z.boolean(),
    shortestMinutes: z.number().int().multipleOf(15).min(MIN_SHORTEST_MINUTES).max(MAX_SHORTEST_MINUTES).default(defaultSettings.shortestMinutes),
    availableTimes: z.array(z.object({
      days: z.array(z.number().int().min(0).max(6)), from: z.number().int().min(0).max(23), to: z.number().int().min(1).max(24),
    }).refine(({ from, to }) => from < to)).default([]),
    severeOn: z.boolean().default(true),
  }),
  recentDrones: z.array(z.object({ drone: droneSchema, edits: editsSchema })).default([]),
  reportName: z.string().max(MAX_NAME_LENGTH).default(''),
  units: z.object({
    wind: z.enum(['kmh', 'ms', 'mph', 'kn']),
    temperature: z.enum(['c', 'f']),
    distance: z.enum(['km', 'mi']),
    height: z.enum(['m', 'ft']),
    rain: z.enum(['mm', 'in']),
  }),
  theme: z.enum(['system', 'light', 'dark']),
  accessibility: z.object({ showMarks: z.boolean(), colourblind: z.boolean() }).default(defaultData.accessibility),
  resultColors: z.string().default(defaultData.resultColors),
  ownColors: z.array(z.object({
    id: z.string(), name: z.string().max(MAX_COLORS_NAME_LENGTH), colors: z.object({ green: colorSchema, yellow: colorSchema, red: colorSchema }),
  })).default([]),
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
