import Storage from 'expo-sqlite/kv-store';

import {
  commonMakes, customDrone, getDroneList, makesInOrder, newerNumbers, readDroneList, refreshDroneList, type DroneList,
} from '../../src/data/droneList';
import bundled from '../../src/data/drones.json';
import { mini4Pro } from '../core/helpers';
import { fakeFetch } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('./fakeStorage'));

const list = bundled as DroneList;
const now = new Date('2027-01-10T00:00:00.000Z');

beforeEach(() => Storage.clear());

test('the list has at least 100 drones with believable numbers', () => {
  expect(list.drones.length).toBeGreaterThanOrEqual(100);
  for (const drone of list.drones) {
    expect(drone.maxWindMs).toBeGreaterThanOrEqual(2);
    expect(drone.maxWindMs).toBeLessThanOrEqual(20);
    expect(drone.minTempC).toBeLessThan(drone.maxTempC);
    // A drone without a source must say that its numbers are not confirmed.
    if (drone.sourceUrl === null) expect(drone.isUnconfirmed).toBe(true);
    else expect(drone.sourceUrl).toMatch(/^https:\/\//);
  }
  expect(readDroneList(list)).not.toBeNull();
  expect(new Set(list.drones.map(({ make, model }) => `${make} ${model}`.toLowerCase())).size).toBe(list.drones.length);
});

test('Mini 3 Pro is in the list, with the numbers of the maker page', () => {
  expect(list.drones.find(({ model }) => model === 'Mini 3 Pro')).toMatchObject({ make: 'DJI', maxWindMs: 10.7, minTempC: -10, maxTempC: 40 });
});

test('Mini 4 Pro matches the maker page', () => {
  expect(list.drones.find((drone) => drone.model === 'Mini 4 Pro')).toMatchObject({
    maxWindMs: 10.7, minTempC: -10, maxTempC: 40, normalSpeedMs: 12, sportSpeedMs: 16, flightTimeMin: 34,
  });
});

test('makes come in two groups, with the rest alphabetical', () => {
  const extra = ['Zeta', 'Alpha', 'DJI'].map((make) => ({ ...mini4Pro, make }));
  const makes = makesInOrder({ version: 1, drones: extra });
  expect(makes.common).toEqual(['DJI']);
  expect(makes.others).toEqual(['Alpha', 'Zeta']);
  expect(commonMakes.length).toBeLessThanOrEqual(10);
});

test('a newer valid list replaces the current one', async () => {
  const newer = { version: list.version + 1, drones: [mini4Pro] };
  await refreshDroneList(fakeFetch(newer), now);
  expect(await getDroneList()).toEqual(newer);
});

test.each<[string, unknown]>([
  ['the same version', { version: list.version, drones: [mini4Pro] }],
  ['an invalid drone', { version: list.version + 1, drones: [{ ...mini4Pro, maxWindMs: 'fast' }] }],
  ['an empty list', { version: list.version + 1, drones: [] }],
  ['text that is not JSON', '<html>'],
])('%s keeps the current list', async (_name, body) => {
  await refreshDroneList(fakeFetch(body), now);
  expect(await getDroneList()).toEqual(list);
});

test('the hosted list is checked at most once a week', async () => {
  const fetcher = fakeFetch(list);
  await refreshDroneList(fetcher, now);
  await refreshDroneList(fetcher, new Date(now.getTime() + 6 * 24 * 3600_000));
  expect(fetcher).toHaveBeenCalledTimes(1);
  await refreshDroneList(fetcher, new Date(now.getTime() + 7 * 24 * 3600_000));
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test('no connection keeps the current list', async () => {
  await refreshDroneList(jest.fn().mockRejectedValue(new Error('offline')), now);
  expect(await getDroneList()).toEqual(list);
});

test('changed numbers are reported and not applied', () => {
  const saved = { ...mini4Pro };
  const changed = { ...mini4Pro, maxWindMs: 12 };
  expect(newerNumbers(saved, { version: 2, drones: [changed] })).toEqual(changed);
  expect(saved.maxWindMs).toBe(10.7);
  expect(newerNumbers(saved, { version: 2, drones: [{ ...mini4Pro, sourceUrl: 'https://example.com' }] })).toBeNull();
  expect(newerNumbers(saved, { version: 2, drones: [] })).toBeNull();
  expect(newerNumbers(customDrone('homemade'), { version: 2, drones: [changed] })).toBeNull();
});

test('custom drones start with careful numbers', () => {
  for (const kind of ['other', 'homemade'] as const) {
    expect(customDrone(kind)).toMatchObject({
      maxWindMs: 8, minTempC: 0, maxTempC: 40, sourceUrl: null,
    });
  }
  expect(customDrone('other').id).not.toBe(customDrone('homemade').id);
});

test('a list with a repeated id is refused', () => {
  expect(readDroneList({ version: 2, drones: [mini4Pro, mini4Pro] })).toBeNull();
});
