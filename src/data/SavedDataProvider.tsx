import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { defaultData, type SavedData } from './backup';
import { loadData, saveData } from './store';

interface SavedDataContext {
  saved: SavedData;
  ready: boolean; // false until the phone's storage has been read
  update: (change: (current: SavedData) => SavedData) => void;
  problem: 'load' | 'save' | null; // what the phone's storage refused
  reload: () => void;
}

const Context = createContext<SavedDataContext>({ saved: defaultData, ready: false, update: () => undefined, problem: null, reload: () => undefined });

export const useSavedData = () => useContext(Context);

export function SavedDataProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<SavedData>(defaultData);
  const [ready, setReady] = useState(false);
  // Holds the newest data, so two quick changes don't undo each other.
  const latest = useRef<SavedData>(defaultData);

  const [problem, setProblem] = useState<SavedDataContext['problem']>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isActive = true;
    loadData().then((data) => {
      if (!isActive) return;
      latest.current = data;
      setSaved(data);
      setReady(true);
      setProblem(null);
    }).catch(() => {
      if (isActive) setProblem('load');
    });
    return () => { isActive = false; };
  }, [attempt]);

  const reload = useCallback(() => setAttempt((current) => current + 1), []);

  const update = useCallback((change: (current: SavedData) => SavedData) => {
    latest.current = change(latest.current);
    setSaved(latest.current);
    saveData(latest.current).then(() => setProblem(null)).catch(() => setProblem('save'));
  }, []);

  const value = useMemo(() => ({ saved, ready, update, problem, reload }), [saved, ready, update, problem, reload]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
