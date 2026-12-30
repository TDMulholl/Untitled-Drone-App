import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { PlaceForecast } from '../../data/forecastService';
import { useSavedData } from '../../data/SavedDataProvider';
import { usePlaceForecast } from '../../data/usePlaceForecast';
import { strings } from '../../strings/en';
import { describeAge } from '../../ui/age';
import { DayTable, type DayTableHandle } from '../../ui/DayTable';
import { DaySelector } from '../../ui/DaySelector';
import { describeMoment, findHour, groupDays, sameTimeOn } from '../../ui/days';
import { IconButton } from '../../ui/IconButton';
import { Button, Page, SPACE, Words } from '../../ui/kit';
import { OpenHourBar } from '../../ui/OpenHourBar';
import { PlaceChanger } from '../../ui/PlaceChanger';
import { useOpenTime } from '../../ui/SelectedTime';
import { useColors } from '../../ui/theme';
import { TimeBar } from '../../ui/TimeBar';

function Days({ placeId, forecast }: { placeId: string; forecast: PlaceForecast }) {
  const { saved } = useSavedData();
  const table = useRef<DayTableHandle>(null);
  const days = useMemo(() => groupDays(forecast), [forecast]);
  const [hourIndex, setHourIndex] = useState(0);
  const select = useCallback((index: number) => {
    setHourIndex(index);
    table.current?.scrollToHour(index);
  }, []);
  // The hour that was tapped, which can be opened on Preflight.
  const [pickedTime, setPickedTime] = useState<string | null>(null);
  const openTime = useOpenTime();
  const togglePicked = useCallback((time: string) => setPickedTime((current) => (current === time ? null : time)), []);
  const pickedIndex = forecast.assessments.findIndex(({ time }) => time === pickedTime);
  const open = (time: string) => {
    openTime({ placeId, time });
    setPickedTime(null);
    router.navigate('/');
  };
  const shownIndex = Math.min(hourIndex, forecast.assessments.length - 1);
  const { dayIndex, hour } = findHour(days, shownIndex);
  return (
    <>
      <View style={styles.time}>
        <DaySelector
          days={days} dayIndex={dayIndex}
          isAtNow={shownIndex === 0} onDay={(target) => select(sameTimeOn(days, shownIndex, target))} onNow={() => select(0)}
        />
        <TimeBar days={days} position={shownIndex} moment={describeMoment(days, shownIndex)} label={shownIndex === 0 ? strings.now.currentHour : hour.clock} onSelect={select} />
      </View>
      <DayTable ref={table} days={days} units={saved.units} onTopHour={setHourIndex} pickedTime={pickedIndex === -1 ? null : pickedTime} onPick={togglePicked} />
      {pickedTime !== null && pickedIndex !== -1 && <OpenHourBar moment={describeMoment(days, pickedIndex, false)} onOpen={() => open(pickedTime)} />}
    </>
  );
}

export default function ForecastScreen() {
  const colors = useColors();
  const { saved, ready } = useSavedData();
  const place = saved.places.find(({ id }) => id === saved.selectedPlaceId) ?? null;
  const { data, loading, refresh } = usePlaceForecast(place);

  if (!ready || (place && !data && loading)) return <Page><ActivityIndicator accessibilityLabel={strings.loading} /></Page>;
  if (!place) {
    return (
      <Page>
        <Words>{strings.now.noPlace}</Words>
        <Button label={strings.now.addPlace} onPress={() => router.push('/add-place')} />
      </Page>
    );
  }
  if (!data || data.freshness === 'expired' || data.assessments.length === 0) {
    return (
      <Page>
        <PlaceChanger name={place.name} color={colors.text} />
        <Words kind="warning">{data ? strings.now.expired : strings.now.noForecast}</Words>
        <Button label={strings.retry} onPress={refresh} disabled={loading} />
      </Page>
    );
  }
  return (
    <View style={[styles.page, { backgroundColor: colors.page }]}>
      <View style={styles.heading}>
        <View style={styles.words}>
          <PlaceChanger name={place.name} color={colors.accent} />
          <Words kind="muted">{`${loading ? strings.age.refreshing : describeAge(data.ageMinutes)}. ${strings.forecast.legend}`}</Words>
          {data.freshness === 'old' && <Words kind="warning">{strings.age.old}</Words>}
        </View>
        <IconButton icon="refresh" label={strings.age.refresh} color={colors.accent} disabled={loading} onPress={refresh} />
      </View>
      <Days key={place.id} placeId={place.id} forecast={data} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: SPACE / 2 },
  heading: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACE, paddingTop: SPACE / 2 },
  words: { flex: 1, gap: 2 },
  time: { paddingHorizontal: SPACE },
});
