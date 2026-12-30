import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import {
  applyDroneChange, resolveLimits, reviewDroneChange, type DroneSpec, type LimitKey, type Style,
} from '../../core/limits';
import { rememberDrone } from '../../core/recentDrones';
import { droneSchema } from '../../data/backup';
import { useSavedData } from '../../data/SavedDataProvider';
import { strings } from '../../strings/en';
import { Button, Card, Choices, Page, Words } from '../../ui/kit';
import { describePair } from '../../ui/limitFields';
import { Tappable } from '../../ui/Tappable';

const text = strings.dronePicker;
const styleOptions = (Object.keys(strings.styles) as Style[]).map((value) => ({ value, label: strings.styles[value] }));

function readDrone(json: string | undefined): DroneSpec | null {
  try {
    const result = droneSchema.safeParse(JSON.parse(json ?? ''));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function Review({ drone }: { drone: DroneSpec }) {
  const { saved, update } = useSavedData();
  const { settings, units } = saved;
  const [style, setStyle] = useState<Style>(settings.style);
  const [unticked, setUnticked] = useState<LimitKey[]>([]);

  const current = resolveLimits(settings.drone, settings.style, settings.purpose, settings.edits);
  const changes = reviewDroneChange(current, resolveLimits(drone, style, settings.purpose, {}));

  const toggle = (key: LimitKey) =>
    setUnticked(unticked.includes(key) ? unticked.filter((other) => other !== key) : [...unticked, key]);

  const apply = () => {
    const changed = changes.map(({ key }) => key);
    const ticked = changed.filter((key) => !unticked.includes(key));
    update((data) => ({
      ...data,
      recentDrones: rememberDrone(data.recentDrones, data.settings, drone),
      settings: { ...data.settings, drone, style, edits: applyDroneChange(current, ticked, changed, data.settings.edits) },
    }));
    // Back to the tab the picker was opened from.
    router.dismissAll();
  };

  return (
    <Page>
      <Words kind="title">{`${drone.make} ${drone.model}`.trim()}</Words>
      {drone.sourceUrl !== null && (
        <Button kind="plain" label={text.source} onPress={() => void Linking.openURL(drone.sourceUrl!)} />
      )}
      {drone.isUnconfirmed && <Words kind="warning">{text.unconfirmed}</Words>}
      <Words kind="heading">{strings.settings.style}</Words>
      <Words kind="muted">{strings.settings.styleHelp}</Words>
      <Choices options={styleOptions} selected={style} onSelect={setStyle} />
      <Words>{changes.length > 0 ? text.choose : text.noChanges}</Words>
      {changes.map(({ key, from, to, currentIsLooser }) => {
        const isTicked = !unticked.includes(key);
        const label = text.change(strings.settings.names[key], describePair(key, from, units), describePair(key, to, units));
        return (
          <Card key={key}>
            <Tappable
              accessibilityRole="checkbox" accessibilityState={{ checked: isTicked }} accessibilityLabel={label}
              onPress={() => toggle(key)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}
            >
              <Words kind="heading">{isTicked ? '☑' : '☐'}</Words>
              <Words style={{ flex: 1 }}>{label}</Words>
            </Tappable>
            {!isTicked && currentIsLooser && <Words kind="warning">{text.looser}</Words>}
          </Card>
        );
      })}
      <Button label={text.apply} onPress={apply} />
    </Page>
  );
}

export default function ReviewScreen() {
  const { drone: json } = useLocalSearchParams<{ drone?: string }>();
  const { ready } = useSavedData();
  const drone = readDrone(json);
  return (
    <>
      <Stack.Screen options={{ title: text.reviewTitle }} />
      {drone && ready ? <Review drone={drone} /> : <Page>{null}</Page>}
    </>
  );
}
