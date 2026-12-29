import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { SavedData } from '../../data/backup';
import { forgetPlace, type PlaceForecast } from '../../data/forecastService';
import { removePlace } from '../../data/places';
import type { Place } from '../../data/placeSearch';
import { useSavedData } from '../../data/SavedDataProvider';
import { usePlaceForecasts } from '../../data/usePlaceForecasts';
import { strings } from '../../strings/en';
import { describeAge } from '../../ui/age';
import { describeNext, describeReason } from '../../ui/describe';
import { IconButton } from '../../ui/IconButton';
import { Button, Card, Page, Words } from '../../ui/kit';
import { LevelBadge } from '../../ui/LevelBadge';
import { useColors } from '../../ui/theme';

const text = strings.places;

const isUsable = (forecast: PlaceForecast | null | undefined): forecast is PlaceForecast =>
  Boolean(forecast && forecast.freshness !== 'expired' && forecast.assessments.length > 0);

// Places with a good time inside the pilot's own times come first, then by the earliest good time.
function sortKey(forecast: PlaceForecast | null | undefined): string {
  if (!isUsable(forecast)) return 'none';
  const [available] = forecast.availableWindows ?? [];
  const good = available ?? forecast.windows.find(({ level }) => level === 'green');
  return good ? `${available || forecast.availableWindows === null ? 'first' : 'later'} ${good.start}` : 'none';
}

function PlaceDetails({ forecast, saved }: { forecast?: PlaceForecast | null; saved: SavedData }) {
  if (forecast === undefined) return <Words kind="muted">{text.loading}</Words>;
  if (forecast === null) return <Words kind="muted">{text.noForecast}</Words>;
  if (!isUsable(forecast)) return <Words kind="muted">{strings.now.expired}</Words>;
  const [assessment] = forecast.assessments;
  const [reason] = assessment.reasons;
  return (
    <>
      <LevelBadge level={assessment.level} label={strings.results[assessment.level]} />
      <Words>{describeNext(assessment.time, forecast, saved.settings)}</Words>
      {forecast.freshness === 'old' && <Words kind="warning">{describeAge(forecast.ageMinutes)}</Words>}
      {reason && <Words kind="muted">{describeReason(reason, saved.units)}</Words>}
    </>
  );
}

// How old the forecasts are, with a button that updates all of them.
function LastUpdate({ forecasts, refreshing, onRefresh }: { forecasts: PlaceForecast[]; refreshing: boolean; onRefresh: () => void }) {
  const colors = useColors();
  const ages = forecasts.map(({ ageMinutes }) => ageMinutes);
  const oldest = describeAge(Math.max(...ages));
  const isSame = describeAge(Math.min(...ages)) === oldest;
  const hasFailed = forecasts.some(({ failures }) => failures.includes('weather'));
  return (
    <View style={styles.update}>
      <View style={styles.words}>
        {refreshing ? <Words kind="muted">{strings.age.refreshing}</Words>
          : ages.length > 0 && <Words kind="muted">{isSame ? oldest : text.oldest(oldest)}</Words>}
        {hasFailed && !refreshing && <Words kind="warning">{strings.age.failed(strings.age.sources.weather)}</Words>}
      </View>
      <IconButton icon="refresh" label={text.refresh} color={colors.accent} disabled={refreshing} onPress={onRefresh} />
    </View>
  );
}

export default function PlacesScreen() {
  const { saved, update } = useSavedData();
  const { forecasts, refreshing, refresh } = usePlaceForecasts();
  const [isEditing, setIsEditing] = useState(false);

  const places = [...saved.places].sort((first, second) => sortKey(forecasts[first.id]).localeCompare(sortKey(forecasts[second.id])));

  const loaded = places.map(({ id }) => forecasts[id]).filter((forecast) => forecast !== null && forecast !== undefined);

  const open = (place: Place) => {
    update((current) => ({ ...current, selectedPlaceId: place.id }));
    router.navigate('/');
  };
  const remove = (place: Place) => {
    update((current) => removePlace(current, place.id));
    void forgetPlace(place.id);
  };

  return (
    <Page>
      {places.length === 0 && <Words>{text.none}</Words>}
      {places.length > 0 && <LastUpdate forecasts={loaded} refreshing={refreshing} onRefresh={refresh} />}
      {places.map((place) => (
        <Card key={place.id}>
          <Pressable accessibilityRole="button" onPress={() => open(place)} style={{ gap: 6 }}>
            <Words kind="heading" testID="place-name">{place.name}</Words>
            <PlaceDetails forecast={forecasts[place.id]} saved={saved} />
          </Pressable>
          {isEditing && <Button kind="plain" label={text.remove(place.name)} onPress={() => remove(place)} />}
        </Card>
      ))}
      <Button label={text.add} onPress={() => router.push('/add-place')} />
      {places.length > 0 && <Button kind="plain" label={isEditing ? text.done : text.edit} onPress={() => setIsEditing(!isEditing)} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  update: { flexDirection: 'row', alignItems: 'center' },
  words: { flex: 1 },
});
