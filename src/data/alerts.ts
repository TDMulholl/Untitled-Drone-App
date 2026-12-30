import Constants from 'expo-constants';
import { z } from 'zod';

import { requestJson, SourceError } from './http';
import { roundCoordinate, type Place } from './placeSearch';
import { readStored, removeStored, updateSource } from './sourceCache';

// Official alerts from Environment and Climate Change Canada. Their licence asks to keep the words unchanged and
// to name the source. See docs/decisions/weather-alerts.md.
export interface WeatherAlert {
  id: string;
  name: string;
  area: string | null;
  text: string;
  issued: string | null;
  starts: string | null;
  ends: string | null; // when the weather is expected to end
  expires: string | null; // when the alert itself is no longer valid
  colour: string | null; // red is the most serious, then orange and yellow
  impact: string | null;
  confidence: string | null;
}

export interface PlaceAlerts {
  alerts: WeatherAlert[];
  hasFailed: boolean; // the newest check failed, so an alert may be missing
  checkedAt: string | null; // the last check that worked
}

const ADDRESS = 'https://api.weather.gc.ca/collections/weather-alerts/items';
const MAX_ALERTS = 50;
const MINUTE_MS = 60_000;
const MAX_AGE_MS = 10 * MINUTE_MS;
const REFUSAL_WAIT_MS = 10 * MINUTE_MS;
const BOX_DEG = 0.001;
// Canada and a little around it. Other places have no alerts there, so they are never sent.
const COVERED = { south: 41, north: 84, west: -142, east: -52 };

const optionalText = z.string().nullish().transform((text) => text?.trim() || null);
const optionalTime = z.string().nullish().transform((text) => {
  const time = Date.parse(text ?? '');
  return Number.isNaN(time) ? null : new Date(time).toISOString();
});
const answerSchema = z.object({
  features: z.array(z.object({
    id: z.string(),
    properties: z.object({
      alert_name_en: z.string(),
      alert_text_en: z.string(),
      feature_name_en: optionalText,
      publication_datetime: optionalTime,
      validity_datetime: optionalTime,
      event_end_datetime: optionalTime,
      expiration_datetime: optionalTime,
      risk_colour_en: optionalText,
      impact_en: optionalText,
      confidence_en: optionalText,
      status_en: optionalText,
    }),
  })),
});

const colours = ['red', 'orange', 'yellow'];
const rank = ({ colour }: WeatherAlert) => {
  const place = colours.indexOf(colour?.toLowerCase() ?? '');
  return place === -1 ? colours.length : place;
};

export function parseAlerts(json: unknown): WeatherAlert[] {
  const answer = answerSchema.safeParse(json);
  if (!answer.success) throw new SourceError('badData', answer.error.message);
  return answer.data.features.map(({ id, properties }) => ({ id, ...properties }))
    .filter(({ status_en: status }) => !/ended|cancel/i.test(status ?? ''))
    .map((alert) => ({
      id: alert.id, name: alert.alert_name_en, area: alert.feature_name_en, text: alert.alert_text_en,
      issued: alert.publication_datetime, starts: alert.validity_datetime, ends: alert.event_end_datetime, expires: alert.expiration_datetime,
      colour: alert.risk_colour_en, impact: alert.impact_en, confidence: alert.confidence_en,
    }))
    .sort((first, second) => rank(first) - rank(second));
}

function fetchAlerts({ latitude, longitude }: Place): Promise<WeatherAlert[]> {
  const [north, east] = [roundCoordinate(latitude), roundCoordinate(longitude)];
  const box = [east - BOX_DEG, north - BOX_DEG, east + BOX_DEG, north + BOX_DEG].map((degrees) => degrees.toFixed(3)).join(',');
  // The service asks each app to name itself.
  const headers = { 'User-Agent': `UntitledDroneApp/${Constants.expoConfig?.version ?? '0'}` };
  return requestJson(`${ADDRESS}?f=json&lang=en&limit=${MAX_ALERTS}&skipGeometry=true&bbox=${box}`, undefined, headers).then(parseAlerts);
}

const alertsKey = (placeId: string) => `alerts.${placeId}`;

export const forgetAlerts = (placeId: string) => removeStored(alertsKey(placeId));

// Places outside this area have no alerts here.
export const hasAlerts = ({ latitude, longitude }: Place) =>
  latitude >= COVERED.south && latitude <= COVERED.north && longitude >= COVERED.west && longitude <= COVERED.east;

export async function getAlerts(place: Place, options: { now?: Date; force?: boolean } = {}): Promise<PlaceAlerts> {
  if (!hasAlerts(place)) return { alerts: [], hasFailed: false, checkedAt: null };
  const now = (options.now ?? new Date()).getTime();
  const key = alertsKey(place.id);
  const isUpdated = await updateSource({
    key, fetchData: () => fetchAlerts(place), maxAgeMs: MAX_AGE_MS, now, force: options.force, refusalWaitMs: REFUSAL_WAIT_MS,
  });
  const stored = await readStored<WeatherAlert[]>(key);
  const alerts = (stored?.data ?? []).filter(({ expires }) => expires === null || Date.parse(expires) > now);
  return { alerts, hasFailed: !isUpdated, checkedAt: stored?.data ? new Date(stored.fetchedAt).toISOString() : null };
}
