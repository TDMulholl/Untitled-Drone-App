import type { PlaceForecast } from '../data/forecastService';
import { strings } from '../strings/en';
import { Button, Words } from './kit';

export function describeAge(ageMinutes: number): string {
  if (ageMinutes < 1) return strings.age.justNow;
  if (ageMinutes < 60) return strings.age.minutes(ageMinutes);
  const hours = Math.floor(ageMinutes / 60);
  return hours < 48 ? strings.age.hours(hours) : strings.age.days(Math.floor(hours / 24));
}

interface DataAgeProps {
  forecast: Pick<PlaceForecast, 'ageMinutes' | 'freshness' | 'failures'>;
  loading: boolean;
  onRefresh: () => void;
}

export function DataAge({ forecast, loading, onRefresh }: DataAgeProps) {
  const failed = forecast.failures.map((source) => strings.age.sources[source]).join(', ');
  return (
    <>
      <Words kind="muted">{describeAge(forecast.ageMinutes)}</Words>
      {forecast.freshness === 'old' && <Words kind="warning">{strings.age.old}</Words>}
      {failed !== '' && <Words kind="warning">{strings.age.failed(failed)}</Words>}
      <Button kind="plain" label={loading ? strings.age.refreshing : strings.age.refresh} disabled={loading} onPress={onRefresh} />
    </>
  );
}
