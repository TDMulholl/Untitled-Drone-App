import type { Style } from '../core/limits';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { describeStyle } from './explain';
import { Card, Choices, Words } from './kit';

const styleOptions = (Object.keys(strings.styles) as Style[]).map((value) => ({ value, label: strings.styles[value] }));

// The flying style, with what the selected one does for the pilot's own drone.
export function StyleCard() {
  const { settings, change } = useSettings();
  return (
    <Card>
      <Words kind="heading">{strings.settings.style}</Words>
      <Choices options={styleOptions} selected={settings.style} onSelect={(style) => change({ style })} />
      {describeStyle(settings).map((line, index) => <Words key={line} kind={index === 0 ? 'body' : 'muted'}>{line}</Words>)}
    </Card>
  );
}
