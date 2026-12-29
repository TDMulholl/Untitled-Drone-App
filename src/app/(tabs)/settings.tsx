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
import { LimitRow } from '../../ui/LimitRow';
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
    <Card>
      <Words kind="heading">{text.drone}</Words>
      <Words>{drone ? `${drone.make} ${drone.model}`.trim() || strings.dronePicker.customTitle : text.noDrone}</Words>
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
  const { style, purpose } = settings;

  return (
    <Page>
      <DroneCard />
      <Card>
        <Words kind="heading">{text.style}</Words>
        <Words kind="muted">{text.styleHelp}</Words>
        <Choices options={listChoices(strings.styles)} selected={style} onSelect={(value) => change({ style: value })} />
      </Card>
      <Card>
        <Words kind="heading">{text.purpose}</Words>
        <Choices options={listChoices(strings.purposes)} selected={purpose} onSelect={(value) => change({ purpose: value })} />
        <Words>{text.purposeDetails[purpose]}</Words>
        <Words kind="muted">{text.purposeHelp}</Words>
      </Card>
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
      {/* A new unit closes an open limit, so a typed number never changes its meaning. */}
      {limitKeys.map((key) => <LimitRow key={`${key} ${Object.values(units).join(' ')}`} limitKey={key} />)}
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
