import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fogRisk } from '../../core/fog';
import { sunHeightDeg } from '../../core/sun';
import type { PlaceForecast } from '../../data/forecastService';
import type { Place } from '../../data/placeSearch';
import { useSavedData } from '../../data/SavedDataProvider';
import { usePlaceAlerts } from '../../data/usePlaceAlerts';
import { usePlaceForecast } from '../../data/usePlaceForecast';
import { strings } from '../../strings/en';
import { describeAge } from '../../ui/age';
import { AlertLine } from '../../ui/AlertLine';
import { describeMoment, groupDays } from '../../ui/days';
import { DroneRow } from '../../ui/DroneRow';
import { goldenHours } from '../../ui/goldenHour';
import { HeightSheet } from '../../ui/HeightSheet';
import { HourPicker } from '../../ui/HourPicker';
import { Button, Words } from '../../ui/kit';
import { LightSheet } from '../../ui/LightSheet';
import { MeasureSheet, type SheetName } from '../../ui/MeasureSheet';
import { MeasureTiles, PAGE_SPACE, useIsTall } from '../../ui/MeasureTiles';
import { PlaceChanger } from '../../ui/PlaceChanger';
import { shortPlace } from '../../ui/places';
import { resultTitle, SummaryCard } from '../../ui/SummaryCard';
import { SummarySheet } from '../../ui/SummarySheet';
import { useColors } from '../../ui/theme';
import { TimeBar } from '../../ui/TimeBar';

const LEGAL_HEIGHT_M = 122;
const LOW_SUN_DEG = 30;

interface PreflightProps {
  place: Place;
  forecast: PlaceForecast;
  loading: boolean;
  onRefresh: () => void;
}

function Preflight({ place, forecast, loading, onRefresh }: PreflightProps) {
  const { settings } = useSavedData().saved;
  // The time is kept rather than its position, because the list moves on every hour.
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [openSheet, setOpenSheet] = useState<SheetName | 'summary' | 'height' | 'light' | null>(null);
  const days = useMemo(() => groupDays(forecast), [forecast]);
  const official = usePlaceAlerts(place);
  const { assessments, weather, windows, availableWindows } = forecast;
  const { timezone } = weather;
  const index = Math.max(0, assessments.findIndex(({ time }) => time === selectedTime));
  const assessment = assessments[index];
  const hour = weather.hours[index];
  const isNow = index === 0;
  const golden = goldenHours(place, assessment.time, timezone);
  const isLowSun = settings.purpose === 'mapping' && assessment.isDaylight &&
    sunHeightDeg(place.latitude, place.longitude, assessment.time) < LOW_SUN_DEG;
  const failures = [...forecast.failures, ...(official.hasFailed ? ['alerts' as const] : [])];
  const failed = failures.map((source) => strings.age.sources[source]).join(', ');
  const warnings = [
    forecast.freshness === 'old' && strings.age.old,
    failed !== '' && strings.age.failed(failed),
    settings.heightM > LEGAL_HEIGHT_M && strings.now.legalNote,
    fogRisk(hour) === 'likely' && strings.now.fogLikely,
    isLowSun && strings.now.lowSun,
  ].filter((warning) => warning !== false);
  const refreshAll = () => {
    onRefresh();
    official.refresh();
  };
  const close = () => setOpenSheet(null);
  const select = (selected: number) => setSelectedTime(selected === 0 ? null : assessments[selected].time);
  // Without the day names, the page still fits a short screen.
  const isTall = useIsTall();

  return (
    <>
      <SummaryCard
        placeName={place.name} forecast={forecast} assessment={assessment} isNow={isNow} loading={loading}
        hasWarning={forecast.freshness === 'old' || failures.length > 0} onRefresh={refreshAll}
        onOpen={() => setOpenSheet('summary')} onGoTo={setSelectedTime}
      />
      <AlertLine alerts={official.alerts} timezone={timezone} />
      {settings.heightM > LEGAL_HEIGHT_M && <Words kind="warning" style={styles.note}>{strings.now.legalShort}</Words>}
      {isLowSun && <Words kind="warning" style={styles.note}>{strings.now.lowSun}</Words>}
      <HourPicker days={days} selectedIndex={index} onSelect={select} />
      <TimeBar hasDayNames={isTall} days={days} hourIndex={index} onSelect={select} />
      <MeasureTiles assessment={assessment} hour={hour} isDailyKp={forecast.kpDaily[index]} golden={golden} onOpen={setOpenSheet} />
      {openSheet === 'height' && <HeightSheet onClose={close} />}
      {openSheet === 'light' && (
        <LightSheet place={place} time={assessment.time} moment={describeMoment(days, index, false)} timezone={timezone} golden={golden} onClose={close} />
      )}
      {openSheet === 'summary' && (
        <SummarySheet
          title={resultTitle(assessment, isNow)} moment={`${shortPlace(place.name)}, ${describeMoment(days, index, false)}`} assessment={assessment}
          warnings={warnings} windows={windows} availableWindows={availableWindows} timezone={timezone} onOpen={setOpenSheet} onClose={close}
        />
      )}
      {openSheet !== null && openSheet !== 'summary' && openSheet !== 'height' && openSheet !== 'light' && (
        <MeasureSheet name={openSheet} assessment={assessment} hour={hour} onClose={close} />
      )}
    </>
  );
}

export default function PreflightScreen() {
  const colors = useColors();
  const { saved, ready } = useSavedData();
  const place = saved.places.find(({ id }) => id === saved.selectedPlaceId) ?? null;
  const { data, loading, refresh } = usePlaceForecast(place);
  const isTall = useIsTall();
  const isUsable = data !== null && data.freshness !== 'expired' && data.assessments.length > 0;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.page }]}>
      <ScrollView contentContainerStyle={[styles.page, !isTall && styles.shortPage]}>
        {!ready && <ActivityIndicator accessibilityLabel={strings.loading} />}
        {ready && <DroneRow />}
        {ready && !place && (
          <>
            <Words>{strings.now.noPlace}</Words>
            <Button label={strings.now.addPlace} onPress={() => router.push('/add-place')} />
          </>
        )}
        {place && !isUsable && (
          <>
            <PlaceChanger name={place.name} color={colors.text} />
            {data && <Words kind="muted">{describeAge(data.ageMinutes)}</Words>}
            {loading && <ActivityIndicator accessibilityLabel={strings.loading} />}
            {!loading && !data && <Words>{strings.now.noForecast}</Words>}
            {data && <Words kind="warning">{strings.now.expired}</Words>}
            {!loading && <Button label={strings.retry} onPress={refresh} />}
          </>
        )}
        {place && isUsable && <Preflight key={place.id} place={place} forecast={data} loading={loading} onRefresh={refresh} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { flexGrow: 1, padding: PAGE_SPACE, gap: PAGE_SPACE - 2 },
  shortPage: { gap: PAGE_SPACE / 2, paddingVertical: PAGE_SPACE / 2 },
  note: { fontSize: 13, lineHeight: 17 },
});
