import { useMemo, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { PlaceForecast } from '../../data/forecastService';
import { useSavedData } from '../../data/SavedDataProvider';
import { usePlaceForecast } from '../../data/usePlaceForecast';
import { strings } from '../../strings/en';
import { describeAge } from '../../ui/DataAge';
import { DayTable, type DayTableHandle } from '../../ui/DayTable';
import { groupDays } from '../../ui/days';
import { Button, Page, SPACE, Words } from '../../ui/kit';
import { useColors } from '../../ui/theme';
import { Timeline } from '../../ui/Timeline';

function Days({ forecast }: { forecast: PlaceForecast }) {
  const { saved } = useSavedData();
  const table = useRef<DayTableHandle>(null);
  const days = useMemo(() => groupDays(forecast), [forecast]);
  return (
    <>
      <Timeline days={days} onSelect={(dayIndex) => table.current?.scrollToDay(dayIndex)} />
      <Words kind="muted" style={styles.legend}>{strings.forecast.legend}</Words>
      <DayTable ref={table} days={days} units={saved.units} />
    </>
  );
}

export default function ForecastScreen() {
  const colors = useColors();
  const { saved, ready } = useSavedData();
  const place = saved.places.find(({ id }) => id === saved.selectedPlaceId) ?? null;
  const { data, loading, refresh } = usePlaceForecast(place);

  if (!ready || (place && !data && loading)) return <Page><ActivityIndicator accessibilityLabel={strings.loading} /></Page>;
  if (!place) return <Page><Words>{strings.now.noPlace}</Words></Page>;
  if (!data || data.freshness === 'expired' || data.assessments.length === 0) {
    return (
      <Page>
        <Words kind="title">{place.name}</Words>
        <Words kind="warning">{data ? strings.now.expired : strings.now.noForecast}</Words>
        <Button label={strings.retry} onPress={refresh} disabled={loading} />
      </Page>
    );
  }
  return (
    <View style={[styles.page, { backgroundColor: colors.page }]}>
      <View style={styles.heading}>
        <Words kind="title">{place.name}</Words>
        <Words kind="muted">{describeAge(data.ageMinutes)}</Words>
        {data.freshness === 'old' && <Words kind="warning">{strings.age.old}</Words>}
      </View>
      <Days forecast={data} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: SPACE / 2 },
  heading: { paddingHorizontal: SPACE, paddingTop: SPACE },
  legend: { paddingHorizontal: SPACE },
});
