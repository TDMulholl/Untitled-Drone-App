import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { SwitchRow } from './kit';

const text = strings.settings;

export function ColourblindSwitch() {
  const { saved, update } = useSavedData();
  return (
    <SwitchRow
      label={text.colourblind} detail={text.colourblindHelp} value={saved.accessibility.colourblind}
      onChange={(colourblind) => update((current) => ({ ...current, accessibility: { ...current.accessibility, colourblind } }))}
    />
  );
}
