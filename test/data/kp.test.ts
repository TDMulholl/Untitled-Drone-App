import { readFileSync } from 'fs';

import { fetchKp, kpAt, parseKp } from '../../src/data/kp';

const threeDay = readFileSync('test/fixtures/kp-3-day.txt', 'utf8');
const outlook = readFileSync('test/fixtures/kp-27-day.txt', 'utf8');
const kp = parseKp(threeDay, outlook);

test('a three-hour block inside the three days', () => {
  expect(kpAt(kp, '2026-12-31T04:00:00.000Z')).toEqual({ value: 4, daily: false });
  expect(kpAt(kp, '2026-12-30T21:00:00.000Z')).toEqual({ value: 3, daily: false });
  expect(kpAt(kp, '2026-12-30T23:59:00.000Z')).toEqual({ value: 3, daily: false });
});

test('the forecast carries on into the new year', () => {
  expect(kpAt(kp, '2027-01-01T01:00:00.000Z')).toEqual({ value: 2.33, daily: false });
});

test('later days use the daily value', () => {
  expect(kpAt(kp, '2027-01-03T12:00:00.000Z')).toEqual({ value: 4, daily: true });
});

test('no value past the 27 days', () => {
  expect(kpAt(kp, '2027-01-23T23:00:00.000Z')?.daily).toBe(true);
  expect(kpAt(kp, '2027-01-24T00:00:00.000Z')).toBeNull();
});

const answer = (text: string, status = 200) => ({ ok: status === 200, status, text: async () => text }) as Response;

test('one failed source still gives the other', async () => {
  const fetcher = jest.fn(async (url: string) => (url.includes('27-day') ? answer('', 500) : answer(threeDay)));
  const partial = await fetchKp(fetcher);
  expect(kpAt(partial, '2026-12-31T04:00:00.000Z')?.value).toBe(4);
  expect(kpAt(partial, '2027-01-10T04:00:00.000Z')).toBeNull();
});

test('two failed or unreadable sources give an error', async () => {
  await expect(fetchKp(jest.fn(async () => answer('', 500)))).rejects.toMatchObject({ kind: 'server' });
  await expect(fetchKp(jest.fn(async () => answer('<html>')))).rejects.toMatchObject({ kind: 'badData' });
});

test('reads real files from NOAA', () => {
  const real = parseKp(readFileSync('test/fixtures/kp-3-day-noaa.txt', 'utf8'), readFileSync('test/fixtures/kp-27-day-noaa.txt', 'utf8'));
  expect(real.blocks).toHaveLength(24);
  expect(real.days).toHaveLength(27);
  expect(kpAt(real, '2026-12-31T05:00:00.000Z')).toEqual({ value: 2.67, daily: false });
  expect(kpAt(real, '2027-01-01T05:00:00.000Z')).toEqual({ value: 3, daily: true });
});
