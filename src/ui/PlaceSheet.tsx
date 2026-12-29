import { router } from 'expo-router';

import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, Choices } from './kit';
import { shortPlace } from './places';
import { Sheet } from './Sheet';

// The saved places, to change the one on the page.
export function PlaceSheet({ onClose }: { onClose: () => void }) {
  const { saved, update } = useSavedData();
  const options = saved.places.map(({ id, name }) => ({ value: id, label: shortPlace(name) }));
  const select = (placeId: string) => {
    update((current) => ({ ...current, selectedPlaceId: placeId }));
    onClose();
  };
  const add = () => {
    onClose();
    router.push('/add-place');
  };
  return (
    <Sheet title={strings.now.places} onClose={onClose}>
      <Choices options={options} selected={saved.selectedPlaceId ?? ''} onSelect={select} />
      <Button kind="plain" label={strings.now.addPlace} onPress={add} />
    </Sheet>
  );
}
