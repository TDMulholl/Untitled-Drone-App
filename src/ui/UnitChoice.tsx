import type { UnitSettings } from '../core/units';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Choices, Words } from './kit';

export const unitOptions: { [Name in keyof UnitSettings]: UnitSettings[Name][] } = {
  wind: ['kmh', 'ms', 'mph', 'kn'], temperature: ['c', 'f'], distance: ['km', 'mi'], height: ['m', 'ft'], rain: ['mm', 'in'],
};

export function UnitChoice<Name extends keyof UnitSettings>({ name }: { name: Name }) {
  const { saved, update } = useSavedData();
  const options = unitOptions[name].map((value) => ({ value, label: strings.settings.unitLabels[value] }));
  return (
    <>
      <Words kind="muted">{strings.settings.unitNames[name]}</Words>
      <Choices
        options={options} selected={saved.units[name]}
        onSelect={(value) => update((current) => ({ ...current, units: { ...current.units, [name]: value } }))}
      />
    </>
  );
}
