import { Accuracy, getCurrentPositionAsync, requestForegroundPermissionsAsync } from 'expo-location';
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { addPlace } from '../data/places';
import { makePlace, MIN_TEXT_LENGTH, searchPlaces, type Place } from '../data/placeSearch';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, Card, Field, Page, Words } from '../ui/kit';
import { PinMap, type Pin } from '../ui/PinMap';

const text = strings.addPlace;
const TYPING_PAUSE_MS = 300;

// Finds places a moment after typing stops, or at once with searchNow.
function usePlaceSearch(query: string) {
  const [results, setResults] = useState<Place[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const newest = useRef(0); // answers to older text are ignored

  const searchNow = async () => {
    newest.current += 1;
    const mine = newest.current;
    let places: Place[] = [];
    let newProblem: string | null = null;
    try {
      places = await searchPlaces(query);
      if (places.length === 0) newProblem = text.noMatch;
    } catch {
      newProblem = text.searchFailed;
    }
    if (mine !== newest.current) return;
    setResults(places);
    setProblem(newProblem);
  };

  const change = (typed: string) => {
    newest.current += 1;
    setProblem(null);
    if (typed.trim().length < MIN_TEXT_LENGTH) setResults([]);
  };

  useEffect(() => {
    if (query.trim().length < MIN_TEXT_LENGTH) return undefined;
    const timer = setTimeout(() => void searchNow(), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
    // Only new text starts a search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return { results, problem, searchNow, change };
}

export default function AddPlaceScreen() {
  const { update } = useSavedData();
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [pin, setPin] = useState<Pin | null>(null);
  const [pinName, setPinName] = useState('');
  const { results, problem, searchNow, change } = usePlaceSearch(query);

  const type = (typed: string) => {
    setQuery(typed);
    setMessage(null);
    change(typed);
  };

  const save = (place: Place) => {
    update((current) => addPlace(current, place));
    router.back();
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
      <Field label={text.search} value={query} onChangeText={type} onSubmit={() => void searchNow()} />
      <Button label={text.searchButton} onPress={() => void searchNow()} />
      {results.map((place) => <Button key={place.id} kind="plain" label={place.name} onPress={() => save(place)} />)}
      {(message ?? problem) !== null && <Words kind="warning">{message ?? problem}</Words>}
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
