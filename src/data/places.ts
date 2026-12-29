import type { SavedData } from './backup';
import type { Place } from './placeSearch';

export function addPlace(data: SavedData, place: Place): SavedData {
  const isSaved = data.places.some(({ id }) => id === place.id);
  return { ...data, places: isSaved ? data.places : [...data.places, place], selectedPlaceId: place.id };
}

export function removePlace(data: SavedData, placeId: string): SavedData {
  const position = data.places.findIndex(({ id }) => id === placeId);
  const places = data.places.filter(({ id }) => id !== placeId);
  // The next place takes over, or the last one when there is no next.
  const next = places[Math.min(position, places.length - 1)]?.id ?? null;
  return {
    ...data,
    places,
    selectedPlaceId: data.selectedPlaceId === placeId ? next : data.selectedPlaceId,
    widgetPlaceId: data.widgetPlaceId === placeId ? null : data.widgetPlaceId,
  };
}
