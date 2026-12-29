import { gstime } from 'satellite.js';

import { countSatellites, type Orbit, type OrbitSet } from '../../src/core/satellites';

const EPOCH = '2026-12-29T00:00:00.000Z';
const OTTAWA = { latitude: 45.421, longitude: -75.691 };

// A satellite that stays above one point on the equator.
function parkedAt(longitude: number, epoch = EPOCH): Orbit {
  const siderealDeg = (gstime(new Date(epoch)) * 180) / Math.PI;
  return {
    id: 1, name: 'TEST', epoch, meanMotion: 1.00273791, eccentricity: 0.00001, inclination: 0.001,
    raan: (((longitude + siderealDeg) % 360) + 360) % 360, argumentOfPerigee: 0, meanAnomaly: 0,
    bstar: 0, meanMotionDot: 0, meanMotionDdot: 0,
  };
}

const orbitSet = (...satellites: Orbit[]): OrbitSet => ({ fetchedAt: EPOCH, satellites });
const count = (orbits: OrbitSet, time = EPOCH) => countSatellites(orbits, OTTAWA.latitude, OTTAWA.longitude, 70, time);

// Longitude difference that puts a parked satellite at a height in the sky, from plain geometry.
function longitudeFor(heightDeg: number): number {
  const latitude = (OTTAWA.latitude * Math.PI) / 180;
  for (let difference = 0; difference < 90; difference += 0.01) {
    const cosine = Math.cos(latitude) * Math.cos((difference * Math.PI) / 180);
    const height = Math.atan((cosine - 6378.137 / 42164) / Math.sqrt(1 - cosine ** 2));
    if ((height * 180) / Math.PI <= heightDeg) return OTTAWA.longitude + difference;
  }
  throw new Error('No such height');
}

test('a satellite parked over Asia is not counted for Ottawa', () => {
  expect(count(orbitSet(parkedAt(110)))).toBe(0);
});

test('only satellites over 10 degrees high are counted', () => {
  expect(count(orbitSet(parkedAt(longitudeFor(9))))).toBe(0);
  expect(count(orbitSet(parkedAt(longitudeFor(11))))).toBe(1);
  expect(count(orbitSet(parkedAt(longitudeFor(11)), parkedAt(-75), parkedAt(110)))).toBe(2);
});

test('orbits cover the whole 14-day forecast and no more', () => {
  expect(count(orbitSet(parkedAt(-75)), '2027-01-13T12:00:00.000Z')).toBe(1);
  expect(count(orbitSet(parkedAt(-75)), '2027-01-15T00:00:00.000Z')).toBeNull();
  expect(count(orbitSet())).toBeNull();
});

test('one satellite with an old orbit does not hide the rest', () => {
  expect(count(orbitSet(parkedAt(-75), parkedAt(-75, '2026-12-01T00:00:00.000Z')))).toBeGreaterThanOrEqual(1);
});
