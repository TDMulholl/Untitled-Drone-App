import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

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
import { Button, Card, Choices, Page, Words } from '../../ui/kit';
import { LevelBadge } from '../../ui/LevelBadge';
import { placeName } from '../../ui/places';
import { Planner } from '../../ui/Planner';
import { useOpenNow, useOpenTime } from '../../ui/SelectedTime';
import { Sheet } from '../../ui/Sheet';
import { Tappable } from '../../ui/Tappable';
import { useColors, useLevelColors } from '../../ui/theme';

const text = strings.places;

const isUsable = (forecast: PlaceForecast | null | undefined): forecast is PlaceForecast =>
  Boolean(forecast && forecast.freshness !== 'expired' && forecast.assessments.length > 0);

// Places with a flight window inside the pilot's own times come first, then by the earliest flight window.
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
  const [assessment] = forecast.steps;
  const [reason] = assessment.reasons;
  return (
    <>
      <LevelBadge level={assessment.level} label={strings.results[assessment.level]} />
      <Words>{describeNext(assessment, forecast, saved.settings)}</Words>
      {forecast.freshness === 'old' && <Words kind="warning">{describeAge(forecast.ageMinutes)}</Words>}
      {reason && <Words kind="muted">{describeReason(reason, saved.units)}</Words>}
    </>
  );
}

// The result as a colour along the left edge, so places are quick to compare.
function ResultStrip({ placeId, forecast }: { placeId: string; forecast?: PlaceForecast | null }) {
  const levelColors = useLevelColors();
  if (!isUsable(forecast)) return null;
  return <View testID={`strip-${placeId}`} style={[styles.strip, { backgroundColor: levelColors[forecast.steps[0].level].back }]} />;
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

// Asks before a place is removed, because the X is easy to touch by accident.
function RemoveSheet({ place, onRemove, onClose }: { place: Place; onRemove: () => void; onClose: () => void }) {
  return (
    <Sheet title={text.askRemove(placeName(place.name))} onClose={onClose}>
      <Button label={text.confirmRemove} onPress={onRemove} />
      <Button kind="plain" label={text.keep} onPress={onClose} />
    </Sheet>
  );
}

export default function PlacesScreen() {
  const colors = useColors();
  const { saved, update } = useSavedData();
  const { forecasts, refreshing, refresh } = usePlaceForecasts();
  const [placeToRemove, setPlaceToRemove] = useState<Place | null>(null);

  const [view, setView] = useState<'list' | 'planner'>('list');
  const openTime = useOpenTime();
  const startNow = useOpenNow();

  const places = useMemo(
    () => [...saved.places].sort((first, second) => sortKey(forecasts[first.id]).localeCompare(sortKey(forecasts[second.id]))), [saved.places, forecasts],
  );
  const planned = useMemo(() => places.map((place) => {
    const forecast = forecasts[place.id];
    return { place, forecast: forecast && !isUsable(forecast) ? null : forecast };
  }), [places, forecasts]);

  const loaded = places.map(({ id }) => forecasts[id]).filter((forecast) => forecast !== null && forecast !== undefined);

  const open = (place: Place) => {
    update((current) => ({ ...current, selectedPlaceId: place.id }));
    router.navigate('/');
  };
  const openNow = (place: Place) => {
    startNow();
    open(place);
  };
  const openAt = (place: Place, time: string) => {
    openTime({ placeId: place.id, time });
    open(place);
  };
  const remove = (place: Place) => {
    update((current) => removePlace(current, place.id));
    void forgetPlace(place.id);
    setPlaceToRemove(null);
  };

  return (
    <Page>
      <Button label={text.add} onPress={() => router.push('/add-place')} />
      {places.length === 0 && <Words>{text.none}</Words>}
      {places.length > 0 && <LastUpdate forecasts={loaded} refreshing={refreshing} onRefresh={refresh} />}
      {places.length > 0 && (
        <Choices
          options={[{ value: 'list', label: strings.planner.views.list }, { value: 'planner', label: strings.planner.views.planner }]}
          selected={view} onSelect={setView}
        />
      )}
      {places.length > 0 && view === 'planner' && <Planner places={planned} settings={saved.settings} onOpen={openAt} />}
      {view === 'list' && places.map((place) => (
        <Card key={place.id} style={styles.card}>
          <ResultStrip placeId={place.id} forecast={forecasts[place.id]} />
          <Tappable accessibilityRole="button" onPress={() => openNow(place)} style={{ gap: 6 }}>
            <View style={styles.name}><Words kind="heading" testID="place-name">{placeName(place.name)}</Words></View>
            <PlaceDetails forecast={forecasts[place.id]} saved={saved} />
          </Tappable>
          <View style={styles.remove}>
            <IconButton icon="close" label={text.remove(placeName(place.name))} color={colors.muted} onPress={() => setPlaceToRemove(place)} />
          </View>
        </Card>
      ))}
      {placeToRemove && <RemoveSheet place={placeToRemove} onRemove={() => remove(placeToRemove)} onClose={() => setPlaceToRemove(null)} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', paddingLeft: 20 },
  strip: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 8 },
  update: { flexDirection: 'row', alignItems: 'center' },
  words: { flex: 1 },
  name: { paddingRight: 32 }, // room for the X
  remove: { position: 'absolute', top: 4, right: 4 },
});
