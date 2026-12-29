import Storage from 'expo-sqlite/kv-store';

import { defaultData, exportData, readImport } from '../../src/data/backup';
import { loadData, saveData } from '../../src/data/store';

jest.mock('expo-sqlite/kv-store', () => {
  const values = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (key: string) => values.get(key) ?? null),
      setItem: jest.fn(async (key: string, value: string) => { values.set(key, value); }),
      removeItem: jest.fn(async (key: string) => { values.delete(key); }),
      clear: jest.fn(async () => { values.clear(); }),
    },
  };
});

beforeEach(() => Storage.clear());

test('new users get the defaults', async () => {
  expect(await loadData()).toEqual(defaultData);
});

test('saved data is read back', async () => {
  const data = { ...defaultData, theme: 'dark' as const };
  await saveData(data);
  expect(await loadData()).toEqual(data);
});

test('a refused import leaves saved data unchanged', async () => {
  const data = { ...defaultData, theme: 'dark' as const };
  await saveData(data);
  expect(readImport(exportData(data).slice(0, 50)).ok).toBe(false);
  expect(await loadData()).toEqual(data);
});

test('damaged data is kept aside and replaced by the defaults', async () => {
  await Storage.setItem('savedData', '{"version":1,"pla');
  expect(await loadData()).toEqual(defaultData);
  expect(await Storage.getItem('savedData.damaged')).toBe('{"version":1,"pla');
});
