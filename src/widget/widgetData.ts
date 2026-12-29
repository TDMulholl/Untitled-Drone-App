import { localTime } from '../core/localTime';
import type { Level } from '../core/types';
import type { SavedData } from '../data/backup';
import type { PlaceForecast } from '../data/forecastService';
import type { Place } from '../data/placeSearch';
import { strings } from '../strings/en';
import { describeNext, describeReason } from '../ui/describe';
import { getLevelColors, type LevelColors } from '../ui/levelColors';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const MAX_AGE_MS = 24 * HOUR_MS;
const APP_LINK = 'droneweather:///';

export interface WidgetState {
  status: Level;
  title: string;
  reason: string;
  nextWindow: string;
  age: string;
}

interface DrawnState extends WidgetState {
  back: string;
  text: string;
}

// Everything the widget needs for the next 24 hours, so it can move on by itself without the network.
export interface WidgetStates {
  place: string;
  url: string; // opened by a tap
  hours: (DrawnState & { until: number })[];
  after: DrawnState; // shown once the hours run out
}

const greyState = (title: string): WidgetState => ({ status: 'none', title, reason: '', nextWindow: '', age: '' });

const withColors = (state: WidgetState, colors: LevelColors = getLevelColors(false)): DrawnState => ({ ...state, ...colors[state.status] });

// The forecast's age was worked out when it was read, so it gives the time of the update.
const fetchTime = (forecast: PlaceForecast, readAt: Date) => readAt.getTime() - forecast.ageMinutes * MINUTE_MS;

function stateForHour(forecast: PlaceForecast, index: number, fetchedAt: number, saved: SavedData): WidgetState {
  const assessment = forecast.assessments[index];
  const { timezone } = forecast.weather;
  const [reason] = assessment.reasons;
  const updated = localTime(new Date(fetchedAt).toISOString(), timezone);
  return {
    status: assessment.level,
    title: strings.results[assessment.level],
    reason: reason ? describeReason(reason, saved.units) : strings.now.allGood,
    nextWindow: describeNext(assessment.time, forecast.windows, timezone),
    age: strings.widget.updated(`${updated.weekday} ${updated.clock}`),
  };
}

const isInHour = (time: string, now: number) => Date.parse(time) <= now && now < Date.parse(time) + HOUR_MS;

export function widgetState(forecast: PlaceForecast | null, now: Date, saved: SavedData): WidgetState {
  const index = forecast?.assessments.findIndex(({ time }) => isInHour(time, now.getTime())) ?? -1;
  if (!forecast || index < 0 || forecast.freshness === 'expired') return greyState(strings.widget.openToUpdate);
  return stateForHour(forecast, index, fetchTime(forecast, now), saved);
}

export function widgetStates(place: Place, forecast: PlaceForecast | null, now: Date, saved: SavedData): WidgetStates {
  const fetchedAt = forecast ? fetchTime(forecast, now) : 0;
  const lastMoment = fetchedAt + MAX_AGE_MS;
  const colors = getLevelColors(saved.accessibility.colourblind);
  const hours = (forecast?.assessments ?? [])
    .map((assessment, index) => ({ start: Date.parse(assessment.time), index }))
    .filter(({ start }) => start < lastMoment)
    .map(({ start, index }) => ({
      ...withColors(stateForHour(forecast!, index, fetchedAt, saved), colors), until: Math.min(start + HOUR_MS, lastMoment),
    }));
  return {
    // The town alone fits on a small widget.
    place: place.name.split(',')[0],
    url: `${APP_LINK}?place=${encodeURIComponent(place.id)}`,
    hours,
    after: withColors(greyState(strings.widget.openToUpdate)),
  };
}

export const noPlaceStates: WidgetStates = {
  place: strings.appName, url: `${APP_LINK}settings`, hours: [], after: withColors(greyState(strings.widget.choosePlace)),
};

// The widget's layout has a copy of this line, because it can't use code from other files.
export const pickState = ({ hours, after }: WidgetStates, now: number): DrawnState =>
  hours.find(({ until }) => now < until) ?? after;
