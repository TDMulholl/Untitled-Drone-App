import { defaultData, exportData, readImport, type SavedData } from '../../src/data/backup';
import { mini4Pro } from '../core/helpers';

const place = { id: '45.421,-75.691', name: 'Ottawa', latitude: 45.421, longitude: -75.691 };
const data: SavedData = {
  ...defaultData, places: [place], selectedPlaceId: place.id, widgetPlaceId: place.id,
  settings: { ...defaultData.settings, drone: mini4Pro, purpose: 'photo', edits: { kp: { yellow: 5, red: null } } },
  disclaimerAcceptedAt: '2026-12-29T00:00:00.000Z',
};
const changed = (change: (copy: any) => void) => {
  const copy = JSON.parse(exportData(data));
  change(copy);
  return JSON.stringify(copy);
};

test('an export can be read back unchanged', () => {
  expect(readImport(exportData(data))).toEqual({ ok: true, data });
});

test('defaults follow Canadian use', () => {
  expect(defaultData.units).toEqual({ wind: 'kmh', temperature: 'c', distance: 'km', height: 'm', rain: 'mm' });
  expect(defaultData.places).toEqual([]);
});

test('a file from a newer app is refused, whatever else changed in it', () => {
  expect(readImport('{"version":2,"somethingNew":true}')).toEqual({ ok: false, reason: 'newerVersion' });
});

test('a cut-off file is refused', () => {
  expect(readImport(exportData(data).slice(0, 100))).toEqual({ ok: false, reason: 'notAFile' });
});

test.each<[string, (copy: any) => void]>([
  ['a negative height', (copy) => { copy.settings.heightM = -5; }],
  ['a height over 1,500 m', (copy) => { copy.settings.heightM = 1600; }],
  ['a missing part', (copy) => { delete copy.places; }],
  ['a latitude off the map', (copy) => { copy.places[0].latitude = 95; }],
  ['an unknown style', (copy) => { copy.settings.style = 'reckless'; }],
  ['a drone with no wind limit', (copy) => { copy.settings.drone.maxWindMs = 0; }],
])('%s is refused', (_name, change) => {
  expect(readImport(changed(change))).toEqual({ ok: false, reason: 'invalid' });
});

test.each(['null', '[]', '3', '{}'])('JSON that is not an export is refused: %s', (text) => {
  expect(readImport(text)).toEqual({ ok: false, reason: 'invalid' });
});

test('a selected place that is not in the list is cleared', () => {
  const result = readImport(changed((copy) => { copy.places = []; }));
  expect(result).toMatchObject({ ok: true, data: { selectedPlaceId: null, widgetPlaceId: null } });
});

test('data saved before limits could be turned off gets the new settings', () => {
  const { accessibility: _accessibility, ...old } = JSON.parse(exportData(defaultData));
  delete old.settings.limitsOff;
  expect(readImport(JSON.stringify(old))).toEqual({ ok: true, data: defaultData });
});

test('data saved with the old return trip distance can still be read', () => {
  const old = { ...defaultData, settings: { ...defaultData.settings, distanceM: 500 } };
  expect(readImport(JSON.stringify(old))).toEqual({ ok: true, data: defaultData });
});

test('a file from before reports has no name for them', () => {
  const result = readImport(changed((copy) => { delete copy.reportName; }));
  expect(result).toMatchObject({ ok: true, data: { reportName: '' } });
});

test('a file from before result colours gets the standard ones', () => {
  const { resultColors: _resultColors, ownColors: _ownColors, ...older } = defaultData;
  expect(readImport(JSON.stringify(older))).toMatchObject({ ok: true, data: { resultColors: 'standard', ownColors: [] } });
});

test('own colours are kept in an export, and anything that is not a colour is refused', () => {
  const own = { id: 'own-1', name: 'Sunset', colors: { green: '#2F6F62', yellow: '#F2B84B', red: '#9B2C4D' } };
  const data = { ...defaultData, resultColors: 'own-1', ownColors: [own] };
  expect(readImport(exportData(data))).toEqual({ ok: true, data });
  const broken = { ...data, ownColors: [{ ...own, colors: { ...own.colors, red: 'red' } }] };
  expect(readImport(JSON.stringify(broken))).toEqual({ ok: false, reason: 'invalid' });
});
