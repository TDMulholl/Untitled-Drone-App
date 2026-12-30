import { router } from 'expo-router';

import type { UnitSettings } from '../../core/units';
import { newerNumbers } from '../../data/droneList';
import { useSavedData } from '../../data/SavedDataProvider';
import { useSettings } from '../../data/useSettings';
import { useDroneList } from '../../data/useDroneList';
import { strings } from '../../strings/en';
import { AvailableTimesCard } from '../../ui/AvailableTimesCard';
import { BackupCard } from '../../ui/BackupCard';
import { ColourblindSwitch } from '../../ui/ColourblindSwitch';
import { FlightWindowsCard } from '../../ui/FlightWindowsCard';
import { HeightInput } from '../../ui/HeightInput';
import { Button, Card, Choices, Page, SwitchRow, Words } from '../../ui/kit';
import { placeName } from '../../ui/places';
import { PurposeCard } from '../../ui/PurposeCard';
import { ReportName } from '../../ui/ReportName';
import { ResultColorsCard } from '../../ui/ResultColorsCard';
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
    <Card testID="drone-card" bar={{ title: text.drone, icon: 'quadcopter' }}>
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
  return (
    <Card bar={{ title: text.accessibility, icon: 'human' }}>
      <ColourblindSwitch />
      <SwitchRow
        label={text.showMarks} detail={text.showMarksHelp} value={saved.accessibility.showMarks}
        onChange={(showMarks) => update((current) => ({ ...current, accessibility: { ...current.accessibility, showMarks } }))}
      />
    </Card>
  );
}

function WidgetCard() {
  const { saved, update } = useSavedData();
  // An empty value stands for no place.
  const options = [...saved.places.map(({ id, name }) => ({ value: id, label: placeName(name) })), { value: '', label: strings.widget.none }];
  return (
    <Card bar={{ title: strings.widget.title, icon: 'widgets-outline' }}>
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
      <StyleCard hasBar />
      <PurposeCard />
      <HeightInput
        hasBar key={units.height} heightM={settings.heightM} unit={units.height} onChange={(heightM) => change({ heightM })}
      />
      <FlightWindowsCard />
      <AvailableTimesCard />
      <WidgetCard />
      <Card testID="reports-card" bar={{ title: strings.report.settings, icon: 'file-document-outline' }}>
        <ReportName />
        <Words kind="muted">{strings.report.nameHelp}</Words>
      </Card>
      <Card bar={{ title: text.units, icon: 'ruler' }}>
        {(Object.keys(unitOptions) as (keyof UnitSettings)[]).map((name) => <UnitChoice key={name} name={name} />)}
      </Card>
      <Card bar={{ title: text.theme, icon: 'theme-light-dark' }}>
        <Choices options={listChoices(text.themes)} selected={saved.theme} onSelect={(theme) => update((current) => ({ ...current, theme }))} />
      </Card>
      <ResultColorsCard />
      <AccessibilityCard />
      <BackupCard />
      <Button kind="plain" label={strings.about.title} onPress={() => router.push('/about')} />
    </Page>
  );
}
