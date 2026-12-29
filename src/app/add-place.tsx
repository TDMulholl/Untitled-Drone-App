import { Accuracy, getCurrentPositionAsync, requestForegroundPermissionsAsync } from 'expo-location';
import { router, Stack } from 'expo-router';
import { useState } from 'react';

import { addPlace } from '../data/places';
import { makePlace, type Place } from '../data/placeSearch';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, Card, Field, Page, Words } from '../ui/kit';
import { PinMap, type Pin } from '../ui/PinMap';
import { PlaceSearch } from '../ui/PlaceSearch';

const text = strings.addPlace;

export default function AddPlaceScreen() {
  const { update } = useSavedData();
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [pin, setPin] = useState<Pin | null>(null);
  const [pinName, setPinName] = useState('');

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
      <PlaceSearch onPick={save} />
      <Button kind="plain" label={text.useLocation} disabled={isBusy} onPress={() => void addMyLocation()} />
      {message !== null && <Words kind="warning">{message}</Words>}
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
