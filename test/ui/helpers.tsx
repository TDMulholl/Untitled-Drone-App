import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { assessHour, type Settings } from '../../src/core/assess';
import { isDaylightHour } from '../../src/core/sun';
import { assessSteps } from '../../src/core/steps';
import type { HourWeather, QuarterWeather } from '../../src/core/types';
import { findAvailableWindows, findWindows } from '../../src/core/windows';
import { defaultData, type SavedData } from '../../src/data/backup';
import type { PlaceForecast } from '../../src/data/forecastService';
import { SavedDataProvider } from '../../src/data/SavedDataProvider';
import { saveData } from '../../src/data/store';
import { makeHour } from '../core/helpers';

const HOUR_MS = 3600_000;
export const ottawa = { id: '45.421,-75.691', name: 'Ottawa, Ontario, Canada', latitude: 45.421, longitude: -75.691 };

interface ForecastOptions extends Partial<Omit<PlaceForecast, 'weather' | 'assessments' | 'steps' | 'windows' | 'availableWindows'>> {
  settings?: Partial<Settings>;
  hourCount?: number;
  startTime?: string;
  now?: string; // the start of the forecast unless set
  kp?: number | null;
  quarters?: QuarterWeather[];
  // Changes the weather of single hours.
  change?: (index: number) => Partial<HourWeather>;
}

export function makeForecast(options: ForecastOptions = {}): PlaceForecast {
  const { settings, hourCount = 24, startTime = '2027-01-02T17:00:00.000Z', kp = 2, change = () => ({}), quarters, now = startTime, ...rest } = options;
  const allSettings = { ...defaultData.settings, ...settings };
  const hours = Array.from({ length: hourCount }, (_unused, index) => makeHour({
    time: new Date(Date.parse(startTime) + index * HOUR_MS).toISOString(), ...change(index),
  }));
  const assessments = hours.map((hour) => assessHour(hour, {
    kp, satellites: 30, isDaylight: isDaylightHour(ottawa.latitude, ottawa.longitude, hour.time),
  }, allSettings));
  const satellitesAt = rest.satellitesAt ?? (() => 30);
  const steps = assessSteps({
    hours, quarters, assessments, satellitesAt, now: Date.parse(now), settings: allSettings, latitude: ottawa.latitude, longitude: ottawa.longitude,
  });
  return {
    assessments, steps,
    satellitesAt,
    weather: { placeId: ottawa.id, fetchedAt: startTime, elevationM: 70, timezone: 'America/Toronto', hours, quarters },
    kpDaily: hours.map(() => false), windows: findWindows(steps, allSettings),
    availableWindows: findAvailableWindows(steps, allSettings, 'America/Toronto'),
    ageMinutes: 12, freshness: 'fresh', failures: [], ...rest,
  };
}

export async function renderWithData(screen: ReactElement, changes: Partial<SavedData> = {}) {
  await saveData({ ...defaultData, places: [ottawa], selectedPlaceId: ottawa.id, ...changes });
  return render(<SavedDataProvider>{screen}</SavedDataProvider>);
}
