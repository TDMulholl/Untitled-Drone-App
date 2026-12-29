import { router } from 'expo-router';

import { limitKeys } from '../../core/limits';
import type { UnitSettings } from '../../core/units';
import type { Accessibility } from '../../data/backup';
import { newerNumbers } from '../../data/droneList';
import { useSavedData } from '../../data/SavedDataProvider';
import { useSettings } from '../../data/useSettings';
import { useDroneList } from '../../data/useDroneList';
import { strings } from '../../strings/en';
import { AvailableTimesCard } from '../../ui/AvailableTimesCard';
import { BackupCard } from '../../ui/BackupCard';
import { HeightInput } from '../../ui/HeightInput';
import { Button, Card, Choices, Page, SwitchRow, Words } from '../../ui/kit';
import { LimitList } from '../../ui/LimitRow';
import { PurposeCard } from '../../ui/PurposeCard';
import { SevereSwitch } from '../../ui/SevereSwitch';
import { StyleCard } from '../../ui/StyleCard';
import { ThresholdTable } from '../../ui/ThresholdTable';
import { UnitChoice, unitOptions } from '../../ui/UnitChoice';

const text = strings.settings;

const listChoices = <Value extends string>(labels: Record<Value, string>) =>
  (Object.keys(labels) as Value[]).map((value) => ({ value, label: labels[value] }));

function DroneCard() {
  const { saved } = useSavedData();
  const list = useDroneList();
  const { drone } = saved.settings;
  const updated = drone && list ? newerNumbers(drone, list) : null;
  return (
    <Card testID="drone-card">
      <Words kind="heading">{text.drone}</Words>
      <Words>{drone ? `${drone.make} ${drone.model}`.trim() || strings.dronePicker.customTitle : text.noDrone}</Words>
      <ThresholdTable />
      {updated && (
        <>
          <Words kind="warning">{text.newNumbers}</Words>
          <Button label={text.reviewNumbers} onPress={() => router.push({ pathname: '/drone/review', params: { drone: JSON.stringify(updated) } })} />
        </>
      )}
      <Button kind={drone ? 'plain' : 'main'} label={drone ? text.changeDrone : text.pickDrone} onPress={() => router.push('/drone/make')} />
    </Card>
  );
}

function AccessibilityCard() {
  const { saved, update } = useSavedData();
  const { accessibility } = saved;
  const change = (changes: Partial<Accessibility>) =>
    update((current) => ({ ...current, accessibility: { ...current.accessibility, ...changes } }));
  return (
    <Card>
      <Words kind="heading">{text.accessibility}</Words>
      <SwitchRow
        label={text.colourblind} detail={text.colourblindHelp} value={accessibility.colourblind}
        onChange={(colourblind) => change({ colourblind })}
      />
      <SwitchRow label={text.showMarks} detail={text.showMarksHelp} value={accessibility.showMarks} onChange={(showMarks) => change({ showMarks })} />
    </Card>
  );
}

function WidgetCard() {
  const { saved, update } = useSavedData();
  // An empty value stands for no place.
  const options = [...saved.places.map(({ id, name }) => ({ value: id, label: name })), { value: '', label: strings.widget.none }];
  return (
    <Card>
      <Words kind="heading">{strings.widget.title}</Words>
      <Words kind="muted">{strings.widget.help}</Words>
      {saved.places.length === 0 ? <Words>{strings.widget.noPlaces}</Words> : (
        <Choices
          options={options} selected={saved.widgetPlaceId ?? ''}
          onSelect={(placeId) => update((current) => ({ ...current, widgetPlaceId: placeId || null }))}
        />
      )}
    </Card>
  );
}

export default function SettingsScreen() {
  const { saved, update } = useSavedData();
  const { settings, change } = useSettings();
  const { units } = saved;

  return (
    <Page>
      <DroneCard />
      <StyleCard />
      <PurposeCard />
      <HeightInput key={units.height} heightM={settings.heightM} unit={units.height} onChange={(heightM) => change({ heightM })} />
      <Card>
        <Words kind="heading">{text.daylight}</Words>
        <Choices
          options={[{ value: 'day', label: text.daylightOnly }, { value: 'any', label: text.anyTime }]}
          selected={settings.daylightOnly ? 'day' : 'any'} onSelect={(value) => change({ daylightOnly: value === 'day' })}
        />
      </Card>
      <AvailableTimesCard />
      <WidgetCard />
      <Words kind="title">{text.limits}</Words>
      <Words kind="muted">{text.limitsHelp}</Words>
      <LimitList limitKeys={limitKeys}><SevereSwitch /></LimitList>
      <Card>
        <Words kind="heading">{text.units}</Words>
        {(Object.keys(unitOptions) as (keyof UnitSettings)[]).map((name) => <UnitChoice key={name} name={name} />)}
      </Card>
      <Card>
        <Words kind="heading">{text.theme}</Words>
        <Choices options={listChoices(text.themes)} selected={saved.theme} onSelect={(theme) => update((current) => ({ ...current, theme }))} />
      </Card>
      <AccessibilityCard />
      <BackupCard />
      <Button kind="plain" label={strings.about.title} onPress={() => router.push('/about')} />
    </Page>
  );
}
