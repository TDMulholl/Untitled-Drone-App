import { Accuracy, getCurrentPositionAsync, requestForegroundPermissionsAsync } from 'expo-location';
import { router, Stack } from 'expo-router';
import { useState } from 'react';

import { addPlace } from '../data/places';
import { makePlace, searchPlaces, type Place } from '../data/placeSearch';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, Card, Field, Page, Words } from '../ui/kit';
import { PinMap, type Pin } from '../ui/PinMap';

const text = strings.addPlace;

export default function AddPlaceScreen() {
  const { update } = useSavedData();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [pin, setPin] = useState<Pin | null>(null);
  const [pinName, setPinName] = useState('');

  const save = (place: Place) => {
    update((current) => addPlace(current, place));
    router.back();
  };

  const search = async () => {
    setIsBusy(true);
    setMessage(null);
    try {
      const places = await searchPlaces(query);
      setResults(places);
      if (places.length === 0) setMessage(text.noMatch);
    } catch {
      setMessage(text.searchFailed);
    }
    setIsBusy(false);
  };

  const addMyLocation = async () => {
    setIsBusy(true);
    setMessage(null);
    try {
      const { granted } = await requestForegroundPermissionsAsync();
      if (granted) {
        const { coords } = await getCurrentPositionAsync({ accuracy: Accuracy.Low });
        save(makePlace(text.locationName, coords.latitude, coords.longitude));
      } else setMessage(text.locationRefused);
    } catch {
      setMessage(text.locationFailed);
    }
    setIsBusy(false);
  };

  return (
    <Page>
      <Stack.Screen options={{ title: text.title }} />
      <Field label={text.search} value={query} onChangeText={setQuery} onSubmit={() => void search()} />
      <Button label={text.searchButton} disabled={isBusy} onPress={() => void search()} />
      {results?.map((place) => <Button key={place.id} kind="plain" label={place.name} onPress={() => save(place)} />)}
      {message !== null && <Words kind="warning">{message}</Words>}
      <Button kind="plain" label={text.useLocation} disabled={isBusy} onPress={() => void addMyLocation()} />
      <Words kind="heading">{text.map}</Words>
      <PinMap pin={pin} onDrop={setPin} />
      {pin && (
        <Card>
          <Field label={text.pinName} value={pinName} onChangeText={setPinName} />
          <Button label={text.savePin} onPress={() => save(makePlace(pinName.trim() || text.pinDefault, pin.latitude, pin.longitude))} />
        </Card>
      )}
    </Page>
  );
}
