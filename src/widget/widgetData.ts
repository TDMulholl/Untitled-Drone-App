import type { Assessment } from '../core/assess';
import { localTime } from '../core/localTime';
import { QUARTER_MS } from '../core/quarters';
import type { Level } from '../core/types';
import { resultColorsOf, standOut, type ResultColors } from '../core/resultColors';
import type { SavedData } from '../data/backup';
import type { PlaceForecast } from '../data/forecastService';
import type { Place } from '../data/placeSearch';
import { strings } from '../strings/en';
import { describeNext } from '../ui/describe';
import { getLevelColors } from '../ui/levelColors';

const MINUTE_MS = 60_000;
const MAX_AGE_MS = 24 * 60 * MINUTE_MS;
const MAX_TOWN_LENGTH = 16;
const APP_LINK = 'droneweather:///';

export interface WidgetState {
  status: Level;
  title: string;
  nextWindow: string;
  shortNext: string; // the same for the understated widget
  age: string;
}

interface DrawnState extends WidgetState {
  back: string;
  text: string;
  edge: string; // of the understated widget in light mode
  darkEdge: string;
}

// Everything the widget needs for the next 24 hours, so it can move on by itself without the network.
export interface WidgetStates {
  place: string;
  url: string; // opened by a tap
  hours: (DrawnState & { until: number })[]; // each lasts 15 minutes or more
  after: DrawnState; // shown once the hours run out
}

const greyState = (title: string): WidgetState => ({ status: 'none', title, nextWindow: '', shortNext: '', age: '' });

// The understated widget's cards, which have the same colours in its layout.
const LIGHT_CARD = '#FFFFFF';
const DARK_CARD = '#1B232B';

function withColors(state: WidgetState, colors?: ResultColors): DrawnState {
  const drawn = getLevelColors(colors)[state.status];
  // The words say the result too, so a yellow edge in light mode can stay yellow.
  return { ...state, ...drawn, edge: standOut(drawn.back, [LIGHT_CARD], 2), darkEdge: standOut(drawn.back, [DARK_CARD], 4.5) };
}

// The forecast's age was worked out when it was read, so it gives the time of the update.
const fetchTime = (forecast: PlaceForecast, readAt: Date) => readAt.getTime() - forecast.ageMinutes * MINUTE_MS;

function stateFor(forecast: PlaceForecast, assessment: Assessment, fetchedAt: number, saved: SavedData): WidgetState {
  const { timezone } = forecast.weather;
  const updated = localTime(new Date(fetchedAt).toISOString(), timezone);
  const isSameDay = updated.dayKey === localTime(assessment.time, timezone).dayKey;
  const nextWindow = describeNext(assessment, forecast, saved.settings);
  return {
    status: assessment.level,
    title: strings.results[assessment.level],
    nextWindow,
    shortNext: nextWindow.replace(strings.now.nextGood(''), strings.widget.next),
    age: strings.widget.updated(isSameDay ? updated.clock : `${updated.weekday} ${updated.clock}`),
  };
}

const isInStep = (time: string, now: number) => Date.parse(time) <= now && now < Date.parse(time) + QUARTER_MS;

export function widgetState(forecast: PlaceForecast | null, now: Date, saved: SavedData): WidgetState {
  const step = forecast?.steps.find(({ time }) => isInStep(time, now.getTime()));
  if (!forecast || !step || forecast.freshness === 'expired') return greyState(strings.widget.openToUpdate);
  return stateFor(forecast, step, fetchTime(forecast, now), saved);
}

// The town alone, short enough to leave room for the update time beside it.
function shortTown(name: string): string {
  const [town] = name.split(',');
  return town.length <= MAX_TOWN_LENGTH ? town : `${town.slice(0, MAX_TOWN_LENGTH - 1).replace(/[ -]+$/, '')}…`;
}

export function widgetStates(place: Place, forecast: PlaceForecast | null, now: Date, saved: SavedData): WidgetStates {
  const fetchedAt = forecast ? fetchTime(forecast, now) : 0;
  const lastMoment = fetchedAt + MAX_AGE_MS;
  const colors = resultColorsOf(saved);
  const hours: WidgetStates['hours'] = [];
  for (const step of forecast?.steps ?? []) {
    const start = Date.parse(step.time);
    if (start >= lastMoment) break;
    const state = withColors(stateFor(forecast!, step, fetchedAt, saved), colors);
    const until = Math.min(start + QUARTER_MS, lastMoment);
    const last = hours[hours.length - 1];
    // The same text for hours on end is kept once.
    if (last && last.title === state.title && last.age === state.age && last.nextWindow === state.nextWindow) last.until = until;
    else hours.push({ ...state, until });
  }
  return {
    place: shortTown(place.name),
    url: `${APP_LINK}?place=${encodeURIComponent(place.id)}&summary=1`,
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
