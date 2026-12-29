import {
  degreesToRadians, ecfToLookAngles, eciToEcf, gstime, json2satrec, propagate, type SatRec,
} from 'satellite.js';

// The path of one satellite, as published by CelesTrak. Angles are in degrees.
export interface Orbit {
  id: number;
  name: string;
  epoch: string;
  meanMotion: number;
  eccentricity: number;
  inclination: number;
  raan: number;
  argumentOfPerigee: number;
  meanAnomaly: number;
  bstar: number;
  meanMotionDot: number;
  meanMotionDdot: number;
}

export interface OrbitSet {
  fetchedAt: string;
  satellites: Orbit[];
}

const LOWEST_HEIGHT_DEG = 10;
// The forecast runs 14 days and an orbit can be a day or two old when fetched.
const LONGEST_USE_MS = 16 * 24 * 3600_000;

interface ReadyOrbits {
  records: SatRec[];
  newestEpoch: number;
}

// Preparing orbits is slow, so it happens once for each download.
const prepared = new WeakMap<OrbitSet, ReadyOrbits>();

function prepare(orbits: OrbitSet): ReadyOrbits {
  let ready = prepared.get(orbits);
  if (!ready) {
    ready = {
      records: orbits.satellites.map((orbit) => json2satrec({
        OBJECT_NAME: orbit.name,
        OBJECT_ID: String(orbit.id),
        EPOCH: orbit.epoch.replace('Z', ''),
        MEAN_MOTION: orbit.meanMotion,
        ECCENTRICITY: orbit.eccentricity,
        INCLINATION: orbit.inclination,
        RA_OF_ASC_NODE: orbit.raan,
        ARG_OF_PERICENTER: orbit.argumentOfPerigee,
        MEAN_ANOMALY: orbit.meanAnomaly,
        EPHEMERIS_TYPE: 0,
        CLASSIFICATION_TYPE: 'U',
        NORAD_CAT_ID: orbit.id,
        ELEMENT_SET_NO: 0,
        REV_AT_EPOCH: 0,
        BSTAR: orbit.bstar,
        MEAN_MOTION_DOT: orbit.meanMotionDot,
        MEAN_MOTION_DDOT: orbit.meanMotionDdot,
      })),
      newestEpoch: Math.max(...orbits.satellites.map((orbit) => Date.parse(orbit.epoch))),
    };
    prepared.set(orbits, ready);
  }
  return ready;
}

// Counts satellites over 10 degrees high with an open sky.
export function countSatellites(
  orbits: OrbitSet, latitude: number, longitude: number, elevationM: number, time: string,
): number | null {
  if (orbits.satellites.length === 0) return null;
  const { records, newestEpoch } = prepare(orbits);
  const date = new Date(time);
  if (Math.abs(date.getTime() - newestEpoch) >= LONGEST_USE_MS) return null;
  const observer = {
    latitude: degreesToRadians(latitude), longitude: degreesToRadians(longitude), height: elevationM / 1000,
  };
  const siderealTime = gstime(date);
  const lowest = degreesToRadians(LOWEST_HEIGHT_DEG);
  return records.filter((record) => {
    const result = propagate(record, date);
    return result !== null && ecfToLookAngles(observer, eciToEcf(result.position, siderealTime)).elevation > lowest;
  }).length;
}
