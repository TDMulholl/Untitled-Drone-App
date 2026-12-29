import Storage from 'expo-sqlite/kv-store';

import { defaultData, exportData, readImport, type SavedData } from './backup';

const KEY = 'savedData';

export async function loadData(): Promise<SavedData> {
  const text = await Storage.getItem(KEY);
  if (text === null) return defaultData;
  const result = readImport(text);
  if (result.ok) return result.data;
  // Damaged data is kept, so it can still be rescued by hand.
  await Storage.setItem(`${KEY}.damaged`, text);
  return defaultData;
}

export async function saveData(data: SavedData): Promise<void> {
  await Storage.setItem(KEY, exportData(data));
}
