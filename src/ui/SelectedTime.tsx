import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface Selected {
  placeId: string;
  time: string;
}
type SelectedState = [Selected | null, (next: Selected | null | ((current: Selected | null) => Selected | null)) => void];
type SummaryState = [string | null, (placeId: string | null) => void];

const Context = createContext<{ time: SelectedState; summary: SummaryState } | null>(null);

// Keeps the time shown on Preflight, so other pages can open one there, and a tap on the widget can open the summary.
export function SelectedTimeProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<Selected | null>(null);
  const [summaryPlaceId, setSummaryPlaceId] = useState<string | null>(null);
  const value = useMemo(() => ({
    time: [selected, setSelected] as SelectedState, summary: [summaryPlaceId, setSummaryPlaceId] as SummaryState,
  }), [selected, summaryPlaceId]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

function useShared(): SelectedState {
  const own = useState<Selected | null>(null);
  return useContext(Context)?.time ?? own;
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

// Asks Preflight to open the summary of a place, for now.
export function useOpenSummary(): (placeId: string) => void {
  const shared = useContext(Context);
  const setTime = shared?.time[1];
  const setPlaceId = shared?.summary[1];
  return useCallback((placeId: string) => {
    setTime?.(null);
    setPlaceId?.(placeId);
  }, [setTime, setPlaceId]);
}

// Whether the summary of this place was asked for. Preflight clears it when the popup closes or changes.
export function useSummaryRequest(placeId: string): { isAsked: boolean; clear: () => void } {
  const [asked, setAsked] = useContext(Context)?.summary ?? [null, () => undefined];
  return { isAsked: asked === placeId, clear: () => setAsked(null) };
}
