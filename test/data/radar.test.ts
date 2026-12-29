import { File } from 'expo-file-system';

import { fetchFrames, frameUrl, getImage, parseTimes, radarArea } from '../../src/data/radar';
import { fakeFetch } from './helpers';

const mockFiles = new Map<string, Uint8Array>();
jest.mock('expo-file-system', () => {
  class MockFile {
    uri: string;
    name: string;
    constructor(folder: { uri: string }, name: string) { this.name = name; this.uri = `${folder.uri}/${name}`; }
    get exists() { return mockFiles.has(this.uri); }
    bytes = async () => mockFiles.get(this.uri);
    delete = () => { mockFiles.delete(this.uri); };
    static downloadFileAsync = jest.fn();
  }
  class MockDirectory {
    uri = 'file:///cache/radar';
    create = jest.fn();
    list = () => [...mockFiles.keys()].map((uri) => new MockFile(this, uri.split('/').pop() ?? ''));
  }
  return { File: MockFile, Directory: MockDirectory, Paths: { cache: {} } };
});
const download = File.downloadFileAsync as jest.Mock;
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
const answer = (bytes: Uint8Array) => download.mockImplementation(async (_url: string, file: File) => { mockFiles.set(file.uri, bytes); return file; });

const place = { id: 'v', name: 'Vancouver', latitude: 49.28271, longitude: -123.12074 };
// As the service gives it.
const times = (span: string) => `<Layer><Dimension name="reference_time" units="ISO8601">2026-12-29T20:36:00Z/2026-12-29T23:36:00Z/PT6M</Dimension>
  <Dimension name="time" units="ISO8601" default="2026-12-29T23:42:00Z" nearestValue="0">${span}</Dimension></Layer>`;
const observed = times('2026-12-29T20:42:00Z/2026-12-29T23:42:00Z/PT6M');
const projected = times('2026-12-29T23:36:00Z/2026-12-30T00:48:00Z/PT6M');

beforeEach(() => { mockFiles.clear(); download.mockReset(); });

test('the times of a layer are read from the description of the service', () => {
  expect(parseTimes(observed)).toEqual({ first: Date.parse('2026-12-29T20:42:00Z'), last: Date.parse('2026-12-29T23:42:00Z') });
  expect(() => parseTimes('<html>Down for maintenance</html>')).toThrow();
});

test('the frames are the last hour, and then the projection after the newest image', async () => {
  const fetcher = jest.fn(async (url: string) => fakeFetch(url.includes('Extrapolation') ? projected : observed)(url));
  const { frames, newestIndex } = await fetchFrames('rain', fetcher);
  expect(frames[0]).toEqual({ time: '2026-12-29T22:42:00.000Z', isProjection: false });
  expect(newestIndex).toBe(10);
  expect(frames[newestIndex]).toEqual({ time: '2026-12-29T23:42:00.000Z', isProjection: false });
  expect(frames[newestIndex + 1]).toEqual({ time: '2026-12-29T23:48:00.000Z', isProjection: true });
  expect(frames[frames.length - 1].time).toBe('2026-12-30T00:48:00.000Z');
  // Each layer is asked for by itself, and the app names itself.
  expect(fetcher.mock.calls.map(([url]) => new URL(url).searchParams.get('layer'))).toEqual(['RADAR_1KM_RRAI', 'Radar_1km_RainPrecipRate-Extrapolation']);
  expect((fetcher.mock.calls[0] as unknown[])[1]).toMatchObject({ headers: { 'User-Agent': expect.stringMatching(/^UntitledDroneApp\//) } });
});

test('without a projection the measured images still show', async () => {
  const fetcher = jest.fn(async (url: string) => (url.includes('Extrapolation') ? fakeFetch('Busy', 500) : fakeFetch(observed))(url));
  const { frames, newestIndex } = await fetchFrames('snow', fetcher);
  expect(frames).toHaveLength(11);
  expect(newestIndex).toBe(10);
});

test('the image is a square of 400 km around the place', () => {
  const { box, corners } = radarArea(place);
  const [[west, north], [east], , [, south]] = corners;
  expect(box).toHaveLength(4);
  expect((north - south) * 111.3).toBeGreaterThan(385);
  expect((north - south) * 111.3).toBeLessThan(415);
  expect((east - west) * 111.3 * Math.cos((place.latitude * Math.PI) / 180)).toBeCloseTo(400, -1);
  // The exact place stays on the phone.
  expect((east + west) / 2).toBeCloseTo(-123.121, 6);
});

test('the address of an image has its layer, area and time', () => {
  const query = new URL(frameUrl('snow', { time: '2026-12-29T23:48:00.000Z', isProjection: true }, radarArea(place))).searchParams;
  expect(Object.fromEntries(query)).toMatchObject({
    REQUEST: 'GetMap', LAYERS: 'Radar_1km_SnowPrecipRate-Extrapolation', CRS: 'EPSG:3857', TIME: '2026-12-29T23:48:00Z', FORMAT: 'image/png', TRANSPARENT: 'TRUE',
  });
});

test('an image is downloaded once', async () => {
  answer(png);
  const url = frameUrl('rain', { time: '2026-12-29T23:42:00.000Z', isProjection: false }, radarArea(place));
  const first = await getImage(url);
  expect(first).toMatch(/^file:\/\/\/cache\/radar\/.+\.png$/);
  expect(await getImage(url)).toBe(first);
  expect(download).toHaveBeenCalledTimes(1);
  expect(download.mock.calls[0][2].headers).toHaveProperty('User-Agent');
});

test('an error message instead of an image is refused, and not kept', async () => {
  answer(new TextEncoder().encode('<?xml version="1.0"?><ServiceException/>'));
  await expect(getImage('https://geo.weather.gc.ca/geomet?x=1')).rejects.toThrow();
  expect(mockFiles.size).toBe(0);
});
