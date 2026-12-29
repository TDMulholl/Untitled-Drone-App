import type { Orbit } from '../core/satellites';
import { requestText, SourceError, type Fetcher } from './http';

export const orbitGroups = ['gps-ops', 'glo-ops', 'galileo', 'beidou'] as const;
export type OrbitGroup = (typeof orbitGroups)[number];

function parseOrbits(csv: string): Orbit[] {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const columns = header.split(',');
  if (!columns.includes('MEAN_MOTION') || lines.length === 0) {
    throw new SourceError('badData', 'No satellite orbits found');
  }
  return lines.map((line) => {
    const cells = line.split(',');
    const read = (name: string) => cells[columns.indexOf(name)];
    const orbit: Orbit = {
      id: Number(read('NORAD_CAT_ID')),
      name: read('OBJECT_NAME'),
      epoch: read('EPOCH'),
      meanMotion: Number(read('MEAN_MOTION')),
      eccentricity: Number(read('ECCENTRICITY')),
      inclination: Number(read('INCLINATION')),
      raan: Number(read('RA_OF_ASC_NODE')),
      argumentOfPerigee: Number(read('ARG_OF_PERICENTER')),
      meanAnomaly: Number(read('MEAN_ANOMALY')),
      bstar: Number(read('BSTAR')),
      meanMotionDot: Number(read('MEAN_MOTION_DOT')),
      meanMotionDdot: Number(read('MEAN_MOTION_DDOT')),
    };
    const epoch = Date.parse(`${orbit.epoch}Z`);
    const numbers = Object.values(orbit).filter((value) => typeof value === 'number');
    if (Number.isNaN(epoch) || numbers.some(Number.isNaN)) throw new SourceError('badData', `Bad orbit: ${line}`);
    return { ...orbit, epoch: new Date(epoch).toISOString() };
  });
}

export async function fetchOrbitGroup(group: OrbitGroup, fetcher?: Fetcher): Promise<Orbit[]> {
  return parseOrbits(await requestText(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=csv`, fetcher));
}
