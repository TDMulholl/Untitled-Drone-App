import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { defaultData, type SavedData } from './backup';
import { loadData, saveData } from './store';

interface SavedDataContext {
  saved: SavedData;
  ready: boolean; // false until the phone's storage has been read
  update: (change: (current: SavedData) => SavedData) => void;
}

const Context = createContext<SavedDataContext>({ saved: defaultData, ready: false, update: () => undefined });

export const useSavedData = () => useContext(Context);

export function SavedDataProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<SavedData>(defaultData);
  const [ready, setReady] = useState(false);
  // Holds the newest data, so two quick changes don't undo each other.
  const latest = useRef<SavedData>(defaultData);

  useEffect(() => {
    let isActive = true;
    void loadData().then((data) => {
      if (!isActive) return;
      latest.current = data;
      setSaved(data);
      setReady(true);
    });
    return () => { isActive = false; };
  }, []);

  const update = useCallback((change: (current: SavedData) => SavedData) => {
    latest.current = change(latest.current);
    setSaved(latest.current);
    void saveData(latest.current);
  }, []);

  const value = useMemo(() => ({ saved, ready, update }), [saved, ready, update]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
