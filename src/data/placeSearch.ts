import { z } from 'zod';

import { requestJson, SourceError, type Fetcher } from './http';

export interface Place {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

const answerSchema = z.object({
  results: z.array(z.object({
    name: z.string(),
    latitude: z.number(),
    longitude: z.number(),
    country_code: z.string().optional(),
    country: z.string().optional(),
    admin1: z.string().optional(),
  })).default([]),
});

const MIN_TEXT_LENGTH = 2;

// Three decimals is about 100 m, which is finer than any forecast.
export const roundCoordinate = (value: number) => Math.round(value * 1000) / 1000;

export function makePlace(name: string, latitude: number, longitude: number): Place {
  const rounded = { latitude: roundCoordinate(latitude), longitude: roundCoordinate(longitude) };
  return { id: `${rounded.latitude},${rounded.longitude}`, name, ...rounded };
}

export async function searchPlaces(text: string, fetcher?: Fetcher): Promise<Place[]> {
  const name = text.trim();
  if (name.length < MIN_TEXT_LENGTH) return [];
  const query = new URLSearchParams({ name, count: '10', language: 'en' });
  const answer = answerSchema.safeParse(
    await requestJson(`https://geocoding-api.open-meteo.com/v1/search?${query}`, fetcher),
  );
  if (!answer.success) throw new SourceError('badData', answer.error.message);
  const inCanada = answer.data.results.filter((result) => result.country_code === 'CA');
  const elsewhere = answer.data.results.filter((result) => result.country_code !== 'CA');
  return [...inCanada, ...elsewhere].map((result) =>
    makePlace([result.name, result.admin1, result.country].filter(Boolean).join(', '), result.latitude, result.longitude));
}
