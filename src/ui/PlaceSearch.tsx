import { useEffect, useRef, useState } from 'react';

import { MIN_TEXT_LENGTH, searchPlaces, type Place } from '../data/placeSearch';
import { strings } from '../strings/en';
import { placeName } from './places';
import { Button, Field, Words } from './kit';

const text = strings.addPlace;
const TYPING_PAUSE_MS = 300;

interface PlaceSearchProps {
  onPick: (place: Place) => void;
}

// Finds places a moment after typing stops, or at once with the search button.
export function PlaceSearch({ onPick }: PlaceSearchProps) {
  const [query, setQuery] = useState('');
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

  const type = (typed: string) => {
    newest.current += 1;
    setQuery(typed);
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

  return (
    <>
      <Field label={text.search} value={query} onChangeText={type} onSubmit={() => void searchNow()} />
      <Button label={text.searchButton} onPress={() => void searchNow()} />
      {results.map((place) => <Button key={place.id} kind="plain" label={placeName(place.name)} onPress={() => onPick(place)} />)}
      {problem !== null && <Words kind="warning">{problem}</Words>}
    </>
  );
}
