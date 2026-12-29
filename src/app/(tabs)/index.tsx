import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { Assessment } from '../../core/assess';
import type { LimitKey } from '../../core/limits';
import { localTime } from '../../core/localTime';
import { fogRisk, lensWarning, type KeptAt } from '../../core/moisture';
import { sunHeightDeg, sunTimes } from '../../core/sun';
import type { HourWeather, Level } from '../../core/types';
import { formatWindow } from '../../core/windows';
import { windAt } from '../../core/wind';
import type { SavedData } from '../../data/backup';
import type { Place } from '../../data/placeSearch';
import type { PlaceForecast } from '../../data/forecastService';
import { useSavedData } from '../../data/SavedDataProvider';
import { usePlaceForecast } from '../../data/usePlaceForecast';
import { strings } from '../../strings/en';
import { DataAge } from '../../ui/DataAge';
import { describeReason, formatHeightText, formatMeasure } from '../../ui/describe';
import { HourPicker } from '../../ui/HourPicker';
import { Button, Card, Choices, Page, SPACE, Words } from '../../ui/kit';
import { MeasureTile } from '../../ui/MeasureTile';
import { NavDroneButton } from '../../ui/NavDroneButton';
import { ReturnTripCard } from '../../ui/ReturnTripCard';
import { StatusBanner } from '../../ui/StatusBanner';

const LEGAL_HEIGHT_M = 122;
const LOW_SUN_DEG = 30;

const worstOf = (first: Level, second: Level): Level =>
  (['red', 'yellow', 'none', 'green'] as const).find((level) => first === level || second === level) ?? 'none';

function describeGoldenHour(place: Place, time: string, timezone: string): string {
  const sun = sunTimes(place.latitude, place.longitude, time);
  const span = (start: string | null, end: string | null) =>
    start && end ? `${localTime(start, timezone).clock} ${strings.windowTo} ${localTime(end, timezone).clock}` : null;
  const morning = span(sun.sunrise, sun.goldenMorningEnd);
  const evening = span(sun.goldenEveningStart, sun.sunset);
  if (morning && evening) return strings.now.goldenBoth(morning, evening);
  return morning ?? evening ?? strings.now.noGoldenHour;
}

interface HourProps {
  assessment: Assessment;
  hour: HourWeather;
  saved: SavedData;
}

function Tiles({ assessment, hour, saved, isDailyKp, goldenHour }: HourProps & { isDailyKp: boolean; goldenHour: string }) {
  const { units, settings } = saved;
  const height = strings.atHeight(formatHeightText(settings.heightM, units));
  const { measures } = assessment;
  const tile = (key: LimitKey, note?: string, level = measures[key].level) => {
    const { value } = measures[key];
    return (
      <MeasureTile key={key} name={strings.measures[key]} level={level} note={note} value={value === null ? null : formatMeasure(key, value, units)} />
    );
  };
  return (
    <View style={styles.tiles}>
      {tile('wind', height)}
      {tile('gust', `${height}, ${strings.estimate}`)}
      {tile('tempLow', height, worstOf(measures.tempLow.level, measures.tempHigh.level))}
      {tile('rainChance')}
      {tile('rainAmount')}
      <MeasureTile name={strings.cloud} value={hour.cloudPct === null ? null : `${Math.round(hour.cloudPct)}%`} />
      {tile('visibility')}
      {tile('kp', isDailyKp ? strings.dailyValue : undefined)}
      {tile('satellites', strings.openSky)}
      <MeasureTile name={strings.now.goldenHour} value={goldenHour} />
    </View>
  );
}

function Moisture({ hour, keptAt, onChange }: { hour: HourWeather; keptAt: KeptAt; onChange: (keptAt: KeptAt) => void }) {
  const fog = fogRisk(hour);
  const lens = hour.tempC === null || hour.dewPointC === null ? null : lensWarning(keptAt, hour.tempC, hour.dewPointC);
  const options = (['outside', 'indoors', 'car'] as const).map((value) => ({ value, label: strings.now.keptAtChoices[value] }));
  return (
    <>
      {fog !== 'none' && (
        <Card>
          <Words kind="heading">{strings.now.fog}</Words>
          <Words>{fog === 'likely' ? strings.now.fogLikely : strings.now.fogPossible}</Words>
        </Card>
      )}
      <Card>
        <Words kind="heading">{strings.now.lens}</Words>
        <Words kind="muted">{strings.now.keptAt}</Words>
        <Choices options={options} selected={keptAt} onSelect={onChange} />
        {lens === null && <Words>{strings.levels.none}</Words>}
        {lens?.fogsOutside && <Words kind="warning">{strings.now.lensOutside}</Words>}
        {lens?.fogsIndoors && <Words kind="warning">{strings.now.lensIndoors}</Words>}
        {lens && !lens.fogsOutside && !lens.fogsIndoors && <Words>{strings.now.lensFine}</Words>}
      </Card>
    </>
  );
}

function HourDetails({ place, forecast }: { place: Place; forecast: PlaceForecast }) {
  const { saved, update } = useSavedData();
  // The time is kept rather than its position, because the list moves on every hour.
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const { assessments, weather, windows } = forecast;
  const { settings, units } = saved;
  const { timezone } = weather;
  const index = Math.max(0, assessments.findIndex((assessment) => assessment.time === selectedTime));
  const assessment = assessments[index];
  const hour = weather.hours[index];
  const laterWindows = windows.filter((window) => window.end > assessment.time).slice(1, 4);
  const isLowSun = settings.purpose === 'mapping' && assessment.isDaylight &&
    sunHeightDeg(place.latitude, place.longitude, assessment.time) < LOW_SUN_DEG;

  return (
    <>
      <StatusBanner
        assessment={assessment} isNow={index === 0} windows={windows} timezone={timezone}
        distanceM={settings.distanceM} units={units}
      />
      {settings.heightM > LEGAL_HEIGHT_M && <Words kind="warning">{strings.now.legalNote}</Words>}
      {isLowSun && <Words kind="warning">{strings.now.lowSun}</Words>}
      <Words kind="heading">{strings.now.pickHour}</Words>
      <HourPicker
        assessments={assessments} timezone={timezone} selectedIndex={index}
        onSelect={(selected) => setSelectedTime(selected === 0 ? null : assessments[selected].time)}
      />
      {assessment.reasons.length > 1 && (
        <Card>
          <Words kind="heading">{strings.now.why}</Words>
          {assessment.reasons.slice(1).map((reason) => (
            <Words key={reason.key}>{describeReason(reason, assessment.returnTrip, settings.distanceM, units)}</Words>
          ))}
        </Card>
      )}
      {laterWindows.length > 0 && (
        <Card>
          <Words kind="heading">{strings.now.moreWindows}</Words>
          {laterWindows.map((window) => <Words key={window.start}>{formatWindow(window, timezone)}</Words>)}
        </Card>
      )}
      <ReturnTripCard
        hasDrone={settings.drone !== null} trip={assessment.returnTrip} distanceM={settings.distanceM} units={units}
        windFromDeg={windAt(hour.winds, settings.heightM)?.directionDeg ?? null} onPickDrone={() => router.push('/drone/make')}
      />
      <Tiles
        assessment={assessment} hour={hour} saved={saved} isDailyKp={forecast.kpDaily[index]}
        goldenHour={describeGoldenHour(place, assessment.time, timezone)}
      />
      <NavDroneButton />
      <Moisture hour={hour} keptAt={saved.keptAt} onChange={(keptAt) => update((current) => ({ ...current, keptAt }))} />
    </>
  );
}

export default function NowScreen() {
  const { saved, ready } = useSavedData();
  const place = saved.places.find(({ id }) => id === saved.selectedPlaceId) ?? null;
  const { data, loading, refresh } = usePlaceForecast(place);

  if (!ready) return <Page><ActivityIndicator accessibilityLabel={strings.loading} /></Page>;
  if (!place) {
    return (
      <Page>
        <Words>{strings.now.noPlace}</Words>
        <Button label={strings.now.addPlace} onPress={() => router.push('/add-place')} />
      </Page>
    );
  }
  const hasHours = data !== null && data.assessments.length > 0;
  const isExpired = data !== null && (data.freshness === 'expired' || !hasHours);
  return (
    <Page>
      <Words kind="title">{place.name}</Words>
      {data && <DataAge forecast={data} loading={loading} onRefresh={refresh} />}
      {!data && loading && <ActivityIndicator accessibilityLabel={strings.loading} />}
      {!data && !loading && (
        <>
          <Words>{strings.now.noForecast}</Words>
          <Button label={strings.retry} onPress={refresh} />
        </>
      )}
      {isExpired && <Words kind="warning">{strings.now.expired}</Words>}
      {data && !isExpired && <HourDetails key={place.id} place={place} forecast={data} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE },
});
