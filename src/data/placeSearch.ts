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
    admin2: z.string().optional(),
    population: z.number().nullish(),
    feature_code: z.string().optional(),
  })).default([]),
});

type Match = z.infer<typeof answerSchema>['results'][number];

export const MIN_TEXT_LENGTH = 2;
const MAX_PLACES = 8;
const MAX_IN_CANADA = 6; // leaves room for other countries

// Three decimals is about 100 m, which is finer than any forecast.
export const roundCoordinate = (value: number) => Math.round(value * 1000) / 1000;

export function makePlace(name: string, latitude: number, longitude: number): Place {
  const rounded = { latitude: roundCoordinate(latitude), longitude: roundCoordinate(longitude) };
  return { id: `${rounded.latitude},${rounded.longitude}`, name, ...rounded };
}

async function requestMatches(name: string, country: string | null, fetcher?: Fetcher): Promise<Match[]> {
  const query = new URLSearchParams({ name, count: '10', language: 'en', ...(country && { countryCode: country }) });
  const answer = answerSchema.safeParse(
    await requestJson(`https://geocoding-api.open-meteo.com/v1/search?${query}`, fetcher),
  );
  if (!answer.success) throw new SourceError('badData', answer.error.message);
  return answer.data.results;
}

// An exact name first, then towns, then lakes, airports and the like. Larger places go first.
function bestFirst(matches: Match[], typed: string): Match[] {
  const isExact = (match: Match) => Number(match.name.toLowerCase() === typed.toLowerCase());
  const isTown = (match: Match) => Number(match.feature_code?.startsWith('PPL') ?? false);
  return [...matches].sort((first, second) =>
    isExact(second) - isExact(first) || isTown(second) - isTown(first) || (second.population ?? 0) - (first.population ?? 0));
}

// Two towns can share a name and province. Their county or region then tells them apart.
function describeMatch(match: Match, _index: number, all: Match[]): Place {
  const isRepeated = all.filter(({ name, admin1 }) => name === match.name && admin1 === match.admin1).length > 1;
  const parts = [match.name, isRepeated ? match.admin2 : undefined, match.admin1, match.country];
  return makePlace(parts.filter(Boolean).join(', '), match.latitude, match.longitude);
}

export async function searchPlaces(text: string, fetcher?: Fetcher): Promise<Place[]> {
  // The search service only knows names such as "St. John's" with the dot.
  const name = text.trim().replace(/^st /i, 'St. ');
  if (name.length < MIN_TEXT_LENGTH) return [];
  // Canada has its own request, because a short text can match ten larger places elsewhere.
  const [canada, world] = await Promise.all([requestMatches(name, 'CA', fetcher), requestMatches(name, null, fetcher)]);
  const inCanada = bestFirst(canada.filter((match) => match.country_code === 'CA'), name);
  const elsewhere = world.filter((match) => match.country_code !== 'CA');
  return [...inCanada.slice(0, Math.max(MAX_IN_CANADA, MAX_PLACES - elsewhere.length)), ...elsewhere].slice(0, MAX_PLACES).map(describeMatch);
}
