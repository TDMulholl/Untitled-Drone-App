import type { Purpose } from '../core/limits';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { describePurpose } from './explain';
import { Card, Choices, Words } from './kit';

const text = strings.settings;
const options = (Object.keys(strings.purposes) as Purpose[]).map((value) => ({ value, label: strings.purposes[value] }));

// What the pilot flies for, with each limit that the selected purpose makes stricter.
export function PurposeCard() {
  const { units } = useSavedData().saved;
  const { settings, change } = useSettings();
  return (
    <Card testID="purpose-card" bar={{ title: text.purpose, icon: 'camera-outline' }}>
      <Choices options={options} selected={settings.purpose} onSelect={(purpose) => change({ purpose })} />
      <Words>{text.purposeDetails[settings.purpose]}</Words>
      {describePurpose(settings, units).map((line) => <Words key={line} kind="muted">{line}</Words>)}
      <Words kind="muted">{text.purposeHelp}</Words>
    </Card>
  );
}
