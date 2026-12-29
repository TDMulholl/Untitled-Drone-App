import { readFileSync } from 'fs';

import { countSatellites } from '../../src/core/satellites';
import { fetchOrbits } from '../../src/data/orbits';
import { fakeFetch } from './helpers';

const csv = [
  'OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT',
  'GPS BIIF-1  (PRN 25),2010-022A,2026-12-28T10:19:41.273376,2.00569741,.0121,54.3,220.1,61.2,300.1,0,U,36585,999,12000,0,-.61E-6,0',
].join('\r\n');

test('reads four satellite groups', async () => {
  const fetcher = fakeFetch(csv);
  const orbits = await fetchOrbits(fetcher);
  expect(fetcher.mock.calls.map(([url]) => new URL(url as string).searchParams.get('GROUP'))).toEqual(
    ['gps-ops', 'glo-ops', 'galileo', 'beidou']);
  expect(orbits.satellites[0]).toEqual({
    id: 36585, name: 'GPS BIIF-1  (PRN 25)', epoch: '2026-12-28T10:19:41.273Z', meanMotion: 2.00569741, eccentricity: 0.0121,
    inclination: 54.3, raan: 220.1, argumentOfPerigee: 61.2, meanAnomaly: 300.1, bstar: 0, meanMotionDot: -6.1e-7, meanMotionDdot: 0,
  });
});

test('a satellite in two groups is kept once', async () => {
  expect((await fetchOrbits(fakeFetch(csv))).satellites).toHaveLength(1);
});

test('stops after the first refusal', async () => {
  const fetcher = fakeFetch('Forbidden', 403);
  await expect(fetchOrbits(fetcher)).rejects.toMatchObject({ kind: 'server' });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test('an unreadable answer is bad data', async () => {
  await expect(fetchOrbits(fakeFetch('No GP data found'))).rejects.toMatchObject({ kind: 'badData' });
});

test('real CelesTrak files give a sensible number of satellites over Ottawa and the far north', async () => {
  const fetcher = jest.fn(async (url: string) => ({
    ok: true, status: 200, text: async () => readFileSync(`test/fixtures/orbits-${new URL(url).searchParams.get('GROUP')}.csv`, 'utf8'),
  }) as Response);
  const orbits = await fetchOrbits(fetcher);
  expect(orbits.satellites.length).toBeGreaterThan(100);
  // Four full systems keep roughly 25 to 50 satellites in view from anywhere.
  for (const [latitude, longitude] of [[45.42, -75.69], [82.5, -62.35]]) {
    const count = countSatellites({ ...orbits, fetchedAt: '2026-12-28T12:00:00.000Z' }, latitude, longitude, 70, '2026-12-29T17:00:00.000Z');
    expect(count).toBeGreaterThan(20);
    expect(count).toBeLessThan(55);
  }
});
