import { localTime } from '../core/localTime';
import { sunTimes } from '../core/sun';
import type { Place } from '../data/placeSearch';
import { strings } from '../strings/en';

export interface GoldenHours {
  morning: string | null;
  evening: string | null;
  next: string | null; // the one that hasn't ended at the given time
}

export function goldenHours(place: Place, time: string, timezone: string): GoldenHours {
  const sun = sunTimes(place.latitude, place.longitude, time);
  const span = (start: string | null, end: string | null) =>
    start && end ? `${localTime(start, timezone).clock} ${strings.windowTo} ${localTime(end, timezone).clock}` : null;
  const morning = span(sun.sunrise, sun.goldenMorningEnd);
  const evening = span(sun.goldenEveningStart, sun.sunset);
  const isMorningOver = sun.goldenMorningEnd !== null && sun.goldenMorningEnd <= time;
  return { morning, evening, next: morning && !isMorningOver ? morning : evening ?? morning };
}
