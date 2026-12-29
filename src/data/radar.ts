import Constants from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';

import { requestText, SourceError, type Fetcher } from './http';
import { roundCoordinate, type Place } from './placeSearch';

// Radar images from Environment and Climate Change Canada. See docs/decisions/rain-radar.md for their rules.
export type RadarKind = 'rain' | 'snow';

export interface RadarFrame {
  time: string;
  isProjection: boolean; // moved on from the newest measured image
}

export interface RadarArea {
  box: number[]; // west, south, east and north in the units of web maps
  corners: [Corner, Corner, Corner, Corner]; // clockwise from the top left
}

type Corner = [longitude: number, latitude: number];

const ADDRESS = 'https://geo.weather.gc.ca/geomet';
const layers = {
  rain: { measured: { name: 'RADAR_1KM_RRAI', style: 'RADARURPPRECIPR14-LINEAR' }, projected: { name: 'Radar_1km_RainPrecipRate-Extrapolation', style: 'Radar-Rain_14colors' } },
  snow: { measured: { name: 'RADAR_1KM_RSNO', style: 'RADARURPPRECIPS14-LINEAR' }, projected: { name: 'Radar_1km_SnowPrecipRate-Extrapolation', style: 'Radar-Snow_14colors' } },
};
const NO_COVERAGE_LAYER = 'RADAR_COVERAGE_RRAI.INV';
const STEP_MS = 6 * 60_000;
const PAST_MS = 60 * 60_000;
const HALF_WIDTH_M = 200_000;
const IMAGE_POINTS = 800;
const EARTH_RADIUS_M = 6_378_137;
const MAX_KEPT_IMAGES = 80;

// The service asks each app to name itself.
const headers = () => ({ 'User-Agent': `UntitledDroneApp/${Constants.expoConfig?.version ?? '0'}` });

export function parseTimes(xml: string): { first: number; last: number } {
  const [, first, last] = /<Dimension name="time"[^>]*>([^/<]+)\/([^/<]+)\/PT6M</.exec(xml) ?? [];
  const times = { first: Date.parse(first), last: Date.parse(last) };
  if (Number.isNaN(times.first) || Number.isNaN(times.last)) throw new SourceError('badData', 'No radar times');
  return times;
}

const requestTimes = (layer: string, fetcher?: Fetcher) =>
  requestText(`${ADDRESS}?service=WMS&version=1.3.0&request=GetCapabilities&layer=${layer}`, fetcher, headers()).then(parseTimes);

// The last hour of measured images, and then a projection of about an hour.
export async function fetchFrames(kind: RadarKind, fetcher?: Fetcher): Promise<{ frames: RadarFrame[]; newestIndex: number }> {
  const { measured, projected } = layers[kind];
  const [seen, ahead] = await Promise.all([requestTimes(measured.name, fetcher), requestTimes(projected.name, fetcher).catch(() => null)]);
  const frames: RadarFrame[] = [];
  const add = (from: number, to: number, isProjection: boolean) => {
    for (let time = from; time <= to; time += STEP_MS) frames.push({ time: new Date(time).toISOString(), isProjection });
  };
  add(Math.max(seen.first, seen.last - PAST_MS), seen.last, false);
  const newestIndex = frames.length - 1;
  if (ahead) add(seen.last + STEP_MS, ahead.last, true);
  return { frames, newestIndex };
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

export function radarArea(place: Pick<Place, 'latitude' | 'longitude'>): RadarArea {
  const latitude = toRadians(roundCoordinate(place.latitude));
  const x = EARTH_RADIUS_M * toRadians(roundCoordinate(place.longitude));
  const y = EARTH_RADIUS_M * Math.log(Math.tan(Math.PI / 4 + latitude / 2));
  // Web maps stretch everything away from the equator.
  const half = HALF_WIDTH_M / Math.cos(latitude);
  const longitudeAt = (east: number) => toDegrees(east / EARTH_RADIUS_M);
  const latitudeAt = (north: number) => toDegrees(2 * Math.atan(Math.exp(north / EARTH_RADIUS_M)) - Math.PI / 2);
  const [west, south, east, north] = [longitudeAt(x - half), latitudeAt(y - half), longitudeAt(x + half), latitudeAt(y + half)];
  return { box: [x - half, y - half, x + half, y + half], corners: [[west, north], [east, north], [east, south], [west, south]] };
}

function imageUrl(layer: string, style: string, { box }: RadarArea, time?: string): string {
  const query = new URLSearchParams({
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', LAYERS: layer, STYLES: style, CRS: 'EPSG:3857', BBOX: box.map(Math.round).join(','),
    WIDTH: String(IMAGE_POINTS), HEIGHT: String(IMAGE_POINTS), FORMAT: 'image/png', TRANSPARENT: 'TRUE', ...(time && { TIME: time }),
  });
  return `${ADDRESS}?${query}`;
}

export function frameUrl(kind: RadarKind, { time, isProjection }: RadarFrame, area: RadarArea): string {
  const { name, style } = layers[kind][isProjection ? 'projected' : 'measured'];
  // The service doesn't accept parts of a second.
  return imageUrl(name, style, area, time.replace('.000Z', 'Z'));
}

// Grey where no radar reaches, so an empty map there doesn't look like dry weather.
export const noCoverageUrl = (area: RadarArea) => imageUrl(NO_COVERAGE_LAYER, '', area);

const folder = () => {
  const directory = new Directory(Paths.cache, 'radar');
  directory.create({ intermediates: true, idempotent: true });
  return directory;
};

const isPng = (bytes: Uint8Array) => bytes[0] === 0x89 && bytes[1] === 0x50;

// Downloads an image and gives its address on the phone. A projection changes with every new measured image,
// so its name also has the time of that image.
export async function getImage(url: string, version = ''): Promise<string> {
  const file = new File(folder(), `${url.replace(/^.*LAYERS=/, '').replace(/[^\w.-]+/g, '_')}${version.replace(/\W/g, '')}.png`);
  if (file.exists) return file.uri;
  await File.downloadFileAsync(url, file, { headers: headers(), idempotent: true });
  // The service answers some errors with a message instead of an image.
  if (isPng(await file.bytes())) return file.uri;
  file.delete();
  throw new SourceError('server', 'No radar image');
}

// Images are of use for an hour or two, so only the newest ones stay.
export function forgetOldImages(): void {
  try {
    const files = folder().list().filter((entry): entry is File => entry instanceof File);
    files.sort((first, second) => (second.modificationTime ?? 0) - (first.modificationTime ?? 0));
    for (const file of files.slice(MAX_KEPT_IMAGES)) file.delete();
  } catch {
    // Android clears the folder by itself when it needs the space.
  }
}
