import { makePlace, searchPlaces } from '../../src/data/placeSearch';
import ottawa from '../fixtures/placeSearch-ottawa.json';
import { fakeFetch } from './helpers';

test('results show the province and country', async () => {
  const places = await searchPlaces('Ottawa', fakeFetch(ottawa));
  expect(places[0]).toEqual({ id: '45.411,-75.698', name: 'Ottawa, Ontario, Canada', latitude: 45.411, longitude: -75.698 });
});

test('Canadian results come first', async () => {
  const swapped = { results: [ottawa.results[1], ottawa.results[0]] };
  expect((await searchPlaces('Ottawa', fakeFetch(swapped)))[0].name).toBe('Ottawa, Ontario, Canada');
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
