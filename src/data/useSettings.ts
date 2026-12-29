import { useMemo } from 'react';

import type { Settings } from '../core/assess';
import { resolveLimits, type LimitKey, type LimitValues } from '../core/limits';
import { useSavedData } from './SavedDataProvider';

// The settings with their limits worked out, and the ways to change them.
export function useSettings() {
  const { saved, update } = useSavedData();
  const { settings } = saved;
  const { drone, style, purpose, edits } = settings;
  const limits = resolveLimits(drone, style, purpose, edits);

  const actions = useMemo(() => {
    const change = (makeChanges: (current: Settings) => Partial<Settings>) =>
      update((data) => ({ ...data, settings: { ...data.settings, ...makeChanges(data.settings) } }));
    return {
      change: (changes: Partial<Settings>) => change(() => changes),
      // Null goes back to the limit from the drone, purpose or general list.
      setEdit: (key: LimitKey, values: LimitValues | null) => change((current) => {
        const newEdits = { ...current.edits };
        if (values) newEdits[key] = values;
        else delete newEdits[key];
        return { edits: newEdits };
      }),
      setLimitOn: (key: LimitKey, isOn: boolean) => change((current) => {
        const others = current.limitsOff.filter((other) => other !== key);
        return { limitsOff: isOn ? others : [...others, key] };
      }),
    };
  }, [update]);

  return { settings, limits, ...actions };
}
