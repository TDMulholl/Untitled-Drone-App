// Stands in for the phone's storage. Kept on globalThis, so it outlives a simulated app restart.
const holder = globalThis as { fakeStorageValues?: Map<string, string> };
holder.fakeStorageValues ??= new Map();
const values = holder.fakeStorageValues;

const fakeStorage = {
  getItem: async (key: string) => values.get(key) ?? null,
  setItem: async (key: string, value: string) => { values.set(key, value); },
  removeItem: async (key: string) => { values.delete(key); },
  clear: async () => { values.clear(); },
};

export default fakeStorage;
