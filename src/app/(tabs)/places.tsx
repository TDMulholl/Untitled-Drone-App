import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import type { UnitSettings } from '../../core/units';
import { formatWindow } from '../../core/windows';
import { forgetPlace, type PlaceForecast } from '../../data/forecastService';
import { removePlace } from '../../data/places';
import type { Place } from '../../data/placeSearch';
import { useSavedData } from '../../data/SavedDataProvider';
import { usePlaceForecasts } from '../../data/usePlaceForecasts';
import { strings } from '../../strings/en';
import { describeAge } from '../../ui/DataAge';
import { describeReason } from '../../ui/describe';
import { Button, Card, LevelBadge, Page, Words } from '../../ui/kit';

const text = strings.places;

const isUsable = (forecast: PlaceForecast | null | undefined): forecast is PlaceForecast =>
  Boolean(forecast && forecast.freshness !== 'expired' && forecast.assessments.length > 0);

function nextGoodWindow(forecast: PlaceForecast | null | undefined) {
  return isUsable(forecast) ? forecast.windows.find(({ level }) => level === 'green') ?? null : null;
}

function PlaceDetails({ forecast, distanceM, units }: { forecast?: PlaceForecast | null; distanceM: number; units: UnitSettings }) {
  if (forecast === undefined) return <Words kind="muted">{text.loading}</Words>;
  if (forecast === null) return <Words kind="muted">{text.noForecast}</Words>;
  if (!isUsable(forecast)) return <Words kind="muted">{strings.now.expired}</Words>;
  const [assessment] = forecast.assessments;
  const window = nextGoodWindow(forecast);
  const [reason] = assessment.reasons;
  return (
    <>
      <LevelBadge level={assessment.level} label={strings.results[assessment.level]} />
      <Words>{window ? text.window(formatWindow(window, forecast.weather.timezone)) : text.noWindow}</Words>
      {forecast.freshness === 'old' && <Words kind="warning">{describeAge(forecast.ageMinutes)}</Words>}
      {reason && <Words kind="muted">{describeReason(reason, assessment.returnTrip, distanceM, units)}</Words>}
    </>
  );
}

export default function PlacesScreen() {
  const { saved, update } = useSavedData();
  const forecasts = usePlaceForecasts();
  const [isEditing, setIsEditing] = useState(false);

  // Places without a good window sort after every date.
  const sortKey = ({ id }: Place) => nextGoodWindow(forecasts[id])?.start ?? 'none';
  const places = [...saved.places].sort((first, second) => sortKey(first).localeCompare(sortKey(second)));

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
      {places.map((place) => (
        <Card key={place.id}>
          <Pressable accessibilityRole="button" onPress={() => open(place)} style={{ gap: 6 }}>
            <Words kind="heading" testID="place-name">{place.name}</Words>
            <PlaceDetails forecast={forecasts[place.id]} distanceM={saved.settings.distanceM} units={saved.units} />
          </Pressable>
          {isEditing && <Button kind="plain" label={text.remove(place.name)} onPress={() => remove(place)} />}
        </Card>
      ))}
      <Button label={text.add} onPress={() => router.push('/add-place')} />
      {places.length > 0 && <Button kind="plain" label={isEditing ? text.done : text.edit} onPress={() => setIsEditing(!isEditing)} />}
    </Page>
  );
}
