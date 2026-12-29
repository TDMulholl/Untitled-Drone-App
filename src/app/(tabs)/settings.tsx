import { router } from 'expo-router';
import { useState } from 'react';

import type { Settings } from '../../core/assess';
import { limitKeys, resolveLimits, type LimitKey, type LimitValues } from '../../core/limits';
import { formatDistance, type UnitSettings } from '../../core/units';
import { MAX_DISTANCE_M } from '../../data/backup';
import { newerNumbers } from '../../data/droneList';
import { useSavedData } from '../../data/SavedDataProvider';
import { useDroneList } from '../../data/useDroneList';
import { strings } from '../../strings/en';
import { BackupCard } from '../../ui/BackupCard';
import { HeightInput } from '../../ui/HeightInput';
import { Button, Card, Choices, Field, Page, Words } from '../../ui/kit';
import { distanceField } from '../../ui/limitFields';
import { LimitRow } from '../../ui/LimitRow';

const text = strings.settings;

const unitOptions: { [Name in keyof UnitSettings]: UnitSettings[Name][] } = {
  wind: ['kmh', 'ms', 'mph', 'kn'], temperature: ['c', 'f'], distance: ['km', 'mi'], height: ['m', 'ft'], rain: ['mm', 'in'],
};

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

function DistanceCard({ distanceM, units, onChange }: { distanceM: number; units: UnitSettings; onChange: (distanceM: number) => void }) {
  const field = distanceField(units);
  const [typed, setTyped] = useState<string | null>(null);
  const [isRefused, setIsRefused] = useState(false);
  const apply = () => {
    const metres = field.read(typed ?? field.show(distanceM));
    const isAllowed = metres !== null && metres > 0 && metres <= MAX_DISTANCE_M;
    setIsRefused(!isAllowed);
    if (!isAllowed) return;
    setTyped(null);
    onChange(metres);
  };
  return (
    <Card>
      <Field isNumber label={text.distance} unit={field.unit} value={typed ?? field.show(distanceM)} onChangeText={setTyped} />
      <Button kind="plain" label={text.set} spokenLabel={`${text.set} ${text.distance}`} onPress={apply} />
      {isRefused && <Words kind="warning">{text.distanceRange(formatDistance(MAX_DISTANCE_M, units.distance))}</Words>}
    </Card>
  );
}

function UnitChoice<Name extends keyof UnitSettings>({ name }: { name: Name }) {
  const { saved, update } = useSavedData();
  const options = unitOptions[name].map((value) => ({ value, label: text.unitLabels[value] }));
  return (
    <>
      <Words kind="muted">{text.unitNames[name]}</Words>
      <Choices
        options={options} selected={saved.units[name]}
        onSelect={(value) => update((current) => ({ ...current, units: { ...current.units, [name]: value } }))}
      />
    </>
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
  const { settings, units } = saved;
  const { drone, style, purpose, edits } = settings;
  const limits = resolveLimits(drone, style, purpose, edits);

  const change = (changes: Partial<Settings>) =>
    update((current) => ({ ...current, settings: { ...current.settings, ...changes } }));
  const setEdit = (key: LimitKey, values: LimitValues | null) =>
    update((current) => {
      const newEdits = { ...current.settings.edits };
      if (values) newEdits[key] = values;
      else delete newEdits[key];
      return { ...current, settings: { ...current.settings, edits: newEdits } };
    });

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
      <DistanceCard key={units.distance} distanceM={settings.distanceM} units={units} onChange={(distanceM) => change({ distanceM })} />
      <Card>
        <Words kind="heading">{text.daylight}</Words>
        <Choices
          options={[{ value: 'day', label: text.daylightOnly }, { value: 'any', label: text.anyTime }]}
          selected={settings.daylightOnly ? 'day' : 'any'} onSelect={(value) => change({ daylightOnly: value === 'day' })}
        />
      </Card>
      <WidgetCard />
      <Words kind="title">{text.limits}</Words>
      <Words kind="muted">{text.limitsHelp}</Words>
      {/* A new unit starts the fields again, so a typed number never changes its meaning. */}
      {limitKeys.map((key) => (
        <LimitRow
          key={`${key} ${Object.values(units).join(' ')}`} limitKey={key} limit={limits[key]} purpose={purpose} units={units}
          onEdit={(values) => setEdit(key, values)} onReset={() => setEdit(key, null)}
        />
      ))}
      <Card>
        <Words kind="heading">{text.units}</Words>
        {(Object.keys(unitOptions) as (keyof UnitSettings)[]).map((name) => <UnitChoice key={name} name={name} />)}
      </Card>
      <Card>
        <Words kind="heading">{text.theme}</Words>
        <Choices options={listChoices(text.themes)} selected={saved.theme} onSelect={(theme) => update((current) => ({ ...current, theme }))} />
      </Card>
      <BackupCard />
      <Button kind="plain" label={strings.about.title} onPress={() => router.push('/about')} />
    </Page>
  );
}
