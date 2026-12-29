import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { SwitchRow } from './kit';

export function SevereSwitch() {
  const { settings, change } = useSettings();
  return (
    <SwitchRow label={strings.settings.severe} detail={strings.settings.severeHelp} value={settings.severeOn} onChange={(severeOn) => change({ severeOn })} />
  );
}
