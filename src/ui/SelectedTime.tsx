import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface Selected {
  placeId: string;
  time: string;
}
type SelectedState = [Selected | null, (next: Selected | null | ((current: Selected | null) => Selected | null)) => void];

const Context = createContext<SelectedState | null>(null);

// Keeps the time shown on Preflight, so other pages can open one there.
export function SelectedTimeProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<Selected | null>(null);
  const value = useMemo((): SelectedState => [selected, setSelected], [selected]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

function useShared(): SelectedState {
  const own = useState<Selected | null>(null);
  return useContext(Context) ?? own;
}

// Opens a time at a place, which Preflight shows as soon as that place is on it.
export const useOpenTime = () => useShared()[1];

// The time picked for one place. Null stands for now.
export function useSelectedTime(placeId: string): [string | null, (time: string | null) => void] {
  const [selected, setSelected] = useShared();
  const select = useCallback((time: string | null) => setSelected((current) =>
    (time !== null ? { placeId, time } : current?.placeId === placeId ? null : current)), [placeId, setSelected]);
  return [selected?.placeId === placeId ? selected.time : null, select];
}
