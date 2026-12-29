import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { HeightInput } from './HeightInput';
import { Words } from './kit';
import { Sheet } from './Sheet';

// Changes the flying height, which the wind, gusts and temperature are worked out for.
export function HeightSheet({ onClose }: { onClose: () => void }) {
  const { units } = useSavedData().saved;
  const { settings, change } = useSettings();
  return (
    <Sheet title={strings.now.height} onClose={onClose}>
      <Words kind="muted">{strings.now.heightHelp}</Words>
      <HeightInput heightM={settings.heightM} unit={units.height} onChange={(heightM) => change({ heightM })} />
    </Sheet>
  );
}
