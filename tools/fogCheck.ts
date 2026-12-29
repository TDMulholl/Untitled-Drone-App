// Compares the app's fog warning with hourly airport reports for 2024.
// Run: npx tsx tools/fogCheck.ts. Downloads about 32 MB. Results are in docs/decisions/fog.md.
import { fogRisk, type FogRisk } from '../src/core/moisture';
import type { HourWeather } from '../src/core/types';

const YEAR = 2024;
const LIKELY_MIN_HOURS = 100;
const airports = [
  { name: 'Ottawa', station: '71628', latitude: 45.3225, longitude: -75.6692 },
  { name: 'Halifax', station: '71395', latitude: 44.8808, longitude: -63.5086 },
  { name: "St. John's", station: '71801', latitude: 47.6186, longitude: -52.7519 },
  { name: 'Calgary', station: '71877', latitude: 51.1139, longitude: -114.0203 },
  { name: 'Vancouver', station: '71892', latitude: 49.1947, longitude: -123.1839 },
];

type Airport = (typeof airports)[number];
interface Count {
  hours: number;
  withFog: number;
}

async function download(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response.text();
}

// Regular hourly reports (type FM-15). True where the report has fog (FG) or freezing fog (FZFG).
// Shallow and patchy fog are not counted.
async function getReports({ station }: Airport): Promise<Map<string, boolean>> {
  const text = await download(`https://noaa-global-hourly-pds.s3.amazonaws.com/${YEAR}/${station}099999.csv`);
  const reports = new Map<string, boolean>();
  for (const line of text.split('\n')) {
    const time = line.match(/"(\d{4}-\d{2}-\d{2}T\d{2}):00:00"/)?.[1];
    if (time && line.includes('"FM-15"') && line.includes('METAR')) reports.set(time, / [+-]?(FZ)?FG[ =]/.test(line.split('RMK')[0]));
  }
  return reports;
}

async function getForecasts({ latitude, longitude }: Airport): Promise<HourWeather[]> {
  const query = new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude), start_date: `${YEAR}-01-01`, end_date: `${YEAR}-12-31`,
    hourly: 'temperature_2m,dew_point_2m,visibility,wind_speed_10m,wind_direction_10m', wind_speed_unit: 'ms',
  });
  const { hourly } = JSON.parse(await download(`https://historical-forecast-api.open-meteo.com/v1/forecast?${query}`));
  return (hourly.time as string[]).map((time, index) => {
    const visibility = hourly.visibility[index];
    const speedMs = hourly.wind_speed_10m[index];
    return {
      time, tempC: hourly.temperature_2m[index], dewPointC: hourly.dew_point_2m[index],
      visibilityKm: visibility === null ? null : visibility / 1000,
      winds: speedMs === null ? [] : [{ heightM: 10, speedMs, directionDeg: hourly.wind_direction_10m[index] ?? 0 }],
    } as unknown as HourWeather;
  });
}

const percent = (part: number, whole: number) => (whole === 0 ? '-' : `${((100 * part) / whole).toFixed(0)}%`);

async function main() {
  const totals: Record<FogRisk, Count> = {
    likely: { hours: 0, withFog: 0 }, none: { hours: 0, withFog: 0 },
  };
  console.log('| Airport | Hours compared | Hours with fog | "Likely" right | No warning, but fog |');
  console.log('| --- | --- | --- | --- | --- |');
  const describe = (counts: Record<FogRisk, Count>, name: string) => {
    const all = Object.values(counts);
    const hours = all.reduce((sum, count) => sum + count.hours, 0);
    const fog = all.reduce((sum, count) => sum + count.withFog, 0);
    const { likely, none } = counts;
    const right = ({ withFog, hours: warned }: Count) => `${withFog} of ${warned} (${percent(withFog, warned)})`;
    console.log(`| ${name} | ${hours} | ${fog} | ${right(likely)} | ${none.withFog} (${percent(none.withFog, fog)} of fog) |`);
  };

  const all = await Promise.all(airports.map(async (airport) => ({
    airport, reports: await getReports(airport), forecasts: await getForecasts(airport),
  })));
  for (const { airport, reports, forecasts } of all) {
    const counts: Record<FogRisk, Count> = {
      likely: { hours: 0, withFog: 0 }, none: { hours: 0, withFog: 0 },
    };
    for (const forecast of forecasts) {
      const hasFog = reports.get(forecast.time.slice(0, 13));
      if (hasFog === undefined) continue;
      const risk = fogRisk(forecast);
      for (const count of [counts[risk], totals[risk]]) {
        count.hours += 1;
        if (hasFog) count.withFog += 1;
      }
    }
    describe(counts, airport.name);
  }
  describe(totals, 'All');
  const { likely } = totals;
  console.log(`Keep "Likely": ${likely.hours >= LIKELY_MIN_HOURS && likely.withFog / likely.hours >= 0.5}`);
}

void main();
