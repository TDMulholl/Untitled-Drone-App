import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fogRisk } from '../../core/fog';
import { localTime } from '../../core/localTime';
import { QUARTERS } from '../../core/quarters';
import { sunHeightDeg } from '../../core/sun';
import type { PlaceForecast } from '../../data/forecastService';
import type { Place } from '../../data/placeSearch';
import { useSavedData } from '../../data/SavedDataProvider';
import { usePlaceAlerts } from '../../data/usePlaceAlerts';
import { usePlaceForecast } from '../../data/usePlaceForecast';
import { strings } from '../../strings/en';
import { describeAge } from '../../ui/age';
import { AlertLine } from '../../ui/AlertLine';
import { describeTime, findHour, groupDays } from '../../ui/days';
import { DroneRow } from '../../ui/DroneRow';
import { goldenHours } from '../../ui/goldenHour';
import { HeightSheet } from '../../ui/HeightSheet';
import { HourPicker } from '../../ui/HourPicker';
import { Button, Words } from '../../ui/kit';
import { LightSheet } from '../../ui/LightSheet';
import { MeasureSheet, type SheetName } from '../../ui/MeasureSheet';
import { MeasureTiles, PAGE_SPACE } from '../../ui/MeasureTiles';
import { momentAt, timeAt } from '../../ui/moment';
import { PlaceChanger } from '../../ui/PlaceChanger';
import { shortPlace } from '../../ui/places';
import { useScreenSize } from '../../ui/screenSize';
import { useSelectedTime, useSummaryRequest, useVisit } from '../../ui/SelectedTime';
import { SummaryCard } from '../../ui/SummaryCard';
import { ShareSheet } from '../../ui/ShareSheet';
import { SummarySheet } from '../../ui/SummarySheet';
import { TEXT } from '../../ui/textSizes';
import { useColors } from '../../ui/theme';
import { TimeBar } from '../../ui/TimeBar';

const LEGAL_HEIGHT_M = 122;
const LOW_SUN_DEG = 30;
const HOUR_MS = 3600_000;

type OpenSheet = SheetName | 'summary' | 'share' | 'height' | 'light' | null;

interface PreflightProps {
  place: Place;
  forecast: PlaceForecast;
  loading: boolean;
  onRefresh: () => void;
}

function Preflight({ place, forecast, loading, onRefresh }: PreflightProps) {
  const { settings } = useSavedData().saved;
  // The time is kept rather than its position, because the list moves on every hour.
  const [selectedTime, setSelectedTime] = useSelectedTime(place.id);
  // Another place starts at now again.
  useEffect(() => () => setSelectedTime(null), [setSelectedTime]);
  const [chosenSheet, setChosenSheet] = useState<OpenSheet>(null);
  // A tap on the widget opens the summary, whatever was open before.
  const summaryRequest = useSummaryRequest(place.id);
  const openSheet = summaryRequest.isAsked ? 'summary' : chosenSheet;
  const setOpenSheet = (sheet: OpenSheet) => {
    summaryRequest.clear();
    setChosenSheet(sheet);
  };
  const days = useMemo(() => groupDays(forecast), [forecast]);
  const official = usePlaceAlerts(place);
  const { assessments, windows, availableWindows } = forecast;
  const { timezone } = forecast.weather;
  const shownMoment = useMemo(
    () => momentAt(place, forecast, settings, selectedTime), [place, forecast, settings, selectedTime],
  );
  const { index, position, isNow, assessment, weather: hour, isEstimate } = shownMoment;
  const { clock } = localTime(assessment.time, timezone);
  const dayTitle = days[findHour(days, index).dayIndex].title;
  const moment = describeTime(dayTitle, clock, null);
  const hourClocks = [index, index + 1].map((hours) => localTime(new Date(Date.parse(assessments[0].time) + hours * HOUR_MS).toISOString(), timezone).clock);
  const quarter = position === index ? null : { clock, from: hourClocks[0], to: hourClocks[1], isEstimate };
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
  const select = (selected: number) => setSelectedTime(timeAt(forecast, selected));
  const { isShort } = useScreenSize();

  return (
    <>
      <SummaryCard
        placeName={place.name} forecast={forecast} assessment={assessment} loading={loading}
        hasWarning={forecast.freshness === 'old' || failures.length > 0} onRefresh={refreshAll}
        onOpen={() => setOpenSheet('summary')} onGoTo={setSelectedTime}
      />
      <AlertLine alerts={official.alerts} timezone={timezone} />
      {settings.heightM > LEGAL_HEIGHT_M && <Words kind="warning" style={styles.note}>{strings.now.legalShort}</Words>}
      {isLowSun && <Words kind="warning" style={styles.note}>{strings.now.lowSun}</Words>}
      <HourPicker days={days} selectedIndex={index} nowLevel={forecast.steps[0].level} isAtNow={isNow} onSelect={select} />
      <TimeBar
        isShort={isShort} days={days} position={position} stepsPerHour={QUARTERS} moment={describeTime(dayTitle, clock, assessment.level)}
        label={isNow ? strings.now.currentHour : clock} onSelect={select}
      />
      <MeasureTiles assessment={assessment} hour={hour} isDailyKp={forecast.kpDaily[index]} golden={golden} onOpen={setOpenSheet} />
      {openSheet === 'height' && <HeightSheet onClose={close} />}
      {openSheet === 'light' && (
        <LightSheet place={place} time={assessment.time} moment={moment} timezone={timezone} golden={golden} onClose={close} />
      )}
      {openSheet === 'summary' && (
        <SummarySheet
          title={strings.results[assessment.level]} moment={`${shortPlace(place.name)}, ${moment}`} assessment={assessment}
          note={quarter?.isEstimate ? strings.quarter.estimate(quarter.from, quarter.to) : undefined} warnings={warnings} windows={windows} availableWindows={availableWindows}
          timezone={timezone} onOpen={setOpenSheet} onShare={() => setOpenSheet('share')} onClose={close}
        />
      )}
      {openSheet === 'share' && (
        <ShareSheet
          place={place} forecast={forecast} moment={shownMoment} official={official} dayTitle={dayTitle}
          isLowConfidence={days[findHour(days, index).dayIndex].isLowConfidence}
          notices={[...(quarter?.isEstimate ? [strings.quarter.estimate(quarter.from, quarter.to)] : []), ...warnings]} onClose={close}
        />
      )}
      {openSheet !== null && openSheet !== 'summary' && openSheet !== 'share' && openSheet !== 'height' && openSheet !== 'light' && (
        <MeasureSheet name={openSheet} assessment={assessment} hour={hour} quarter={quarter} onClose={close} />
      )}
    </>
  );
}

export default function PreflightScreen() {
  const colors = useColors();
  const { saved, ready } = useSavedData();
  const place = saved.places.find(({ id }) => id === saved.selectedPlaceId) ?? null;
  const { data, loading, refresh } = usePlaceForecast(place);
  const { isShort } = useScreenSize();
  const visit = useVisit();
  const isUsable = data !== null && data.freshness !== 'expired' && data.assessments.length > 0;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.page }]}>
      <ScrollView contentContainerStyle={[styles.page, isShort && styles.shortPage]}>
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
        {place && isUsable && <Preflight key={`${place.id} ${visit}`} place={place} forecast={data} loading={loading} onRefresh={refresh} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { flexGrow: 1, padding: PAGE_SPACE, gap: PAGE_SPACE - 2 },
  shortPage: { gap: PAGE_SPACE / 2 - 1, paddingVertical: PAGE_SPACE / 2 },
  note: TEXT.note,
});
