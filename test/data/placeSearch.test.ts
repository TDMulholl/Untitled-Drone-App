import { makePlace, searchPlaces } from '../../src/data/placeSearch';
import ottawa from '../fixtures/placeSearch-ottawa.json';
import { fakeFetch } from './helpers';

test('results show the province and country', async () => {
  const places = await searchPlaces('Ottawa', fakeFetch(ottawa));
  expect(places[0]).toEqual({ id: '45.411,-75.698', name: 'Ottawa, Ontario, Canada', latitude: 45.411, longitude: -75.698 });
});

const match = (name: string, country_code: string, population?: number, feature_code = 'PPL') =>
  ({ name, country_code, population, feature_code, latitude: Math.random() * 80, longitude: 0 });

// Answers the Canadian search and the worldwide search separately.
const searchFetch = (canada: object[], world: object[]) =>
  jest.fn(async (url: string) => new Response(JSON.stringify({ results: url.includes('countryCode=CA') ? canada : world })));

test('Canadian towns come first, larger ones before smaller ones and other places last', async () => {
  const canada = [match('Tor Peak', 'CA', undefined, 'PK'), match('Torquay', 'CA'), match('Torbay', 'CA', 7852), match('Toronto', 'CA', 2794356)];
  const world = [canada[3], match('Turin', 'IT', 847287)];
  const names = (await searchPlaces('tor', searchFetch(canada, world))).map(({ name }) => name);
  expect(names).toEqual(['Toronto', 'Torbay', 'Torquay', 'Tor Peak', 'Turin']);
});

test('an exact name comes before a larger town', async () => {
  const canada = [match('Londonderry', 'CA', 90000), match('London', 'CA', 100)];
  expect((await searchPlaces('london', searchFetch(canada, [])))[0].name).toBe('London');
});

test('at most eight places are listed, with room for other countries', async () => {
  const many = (country: string) => Array.from({ length: 10 }, (_unused, index) => match(`${country} ${index}`, country, 1000 - index));
  const names = (await searchPlaces('many', searchFetch(many('CA'), many('US')))).map(({ name }) => name);
  expect(names).toEqual(['CA 0', 'CA 1', 'CA 2', 'CA 3', 'CA 4', 'CA 5', 'US 0', 'US 1']);
});

test('towns with the same name show their county', async () => {
  const twins = ['Niagara', 'Perth'].map((admin2) => ({ ...match('St. Johns', 'CA'), admin1: 'Ontario', admin2 }));
  const names = (await searchPlaces('st johns', searchFetch(twins, []))).map(({ name }) => name);
  expect(names).toEqual(['St. Johns, Niagara, Ontario', 'St. Johns, Perth, Ontario']);
});

test('"St John" finds "St. John\'s"', async () => {
  const fetcher = searchFetch([], []);
  await searchPlaces('st john', fetcher);
  expect(fetcher.mock.calls[0][0]).toContain('name=St.+john');
});

test('text under two characters makes no request', async () => {
  const fetcher = fakeFetch(ottawa);
  expect(await searchPlaces(' O ', fetcher)).toEqual([]);
  expect(fetcher).not.toHaveBeenCalled();
});

test('no match gives an empty list', async () => {
  expect(await searchPlaces('zzzz', fakeFetch({ generationtime_ms: 1 }))).toEqual([]);
});

test('coordinates are rounded, and the same spot has the same id', () => {
  expect(makePlace('Field', 45.12345, -75.98765)).toEqual({ id: '45.123,-75.988', name: 'Field', latitude: 45.123, longitude: -75.988 });
});
