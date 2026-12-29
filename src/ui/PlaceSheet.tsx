import { router } from 'expo-router';

import type { Place } from '../data/placeSearch';
import { addPlace } from '../data/places';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, Choices, Words } from './kit';
import { shortPlace } from './places';
import { PlaceSearch } from './PlaceSearch';
import { Sheet } from './Sheet';

// Changes the place on the page: a search for a new one, or one of the saved places.
export function PlaceSheet({ onClose }: { onClose: () => void }) {
  const { saved, update } = useSavedData();
  const options = saved.places.map(({ id, name }) => ({ value: id, label: shortPlace(name) }));
  const select = (placeId: string) => {
    update((current) => ({ ...current, selectedPlaceId: placeId }));
    onClose();
  };
  const pick = (place: Place) => {
    update((current) => addPlace(current, place));
    onClose();
  };
  const openMap = () => {
    onClose();
    router.push('/add-place');
  };
  return (
    <Sheet title={strings.now.places} onClose={onClose}>
      <PlaceSearch onPick={pick} />
      {options.length > 0 && <Words kind="heading">{strings.now.savedPlaces}</Words>}
      <Choices options={options} selected={saved.selectedPlaceId ?? ''} onSelect={select} />
      <Button kind="plain" label={strings.now.mapOrLocation} onPress={openMap} />
    </Sheet>
  );
}
