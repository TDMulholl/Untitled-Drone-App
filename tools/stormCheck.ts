// Compares the app's thunderstorm and freezing rain warnings with hourly airport reports for 2024.
// Run: npx tsx tools/stormCheck.ts. Downloads about 45 MB. Results are in docs/decisions/storms-and-ice.md.
import { readCondition, type Severe } from '../src/core/condition';

const YEAR = 2024;
const airports = [
  { name: 'Calgary', station: '71877', latitude: 51.1139, longitude: -114.0203 },
  { name: 'Edmonton', station: '71123', latitude: 53.3097, longitude: -113.5797 },
  { name: 'Halifax', station: '71395', latitude: 44.8808, longitude: -63.5086 },
  { name: 'Regina', station: '71863', latitude: 50.4319, longitude: -104.6658 },
  { name: 'Toronto', station: '71624', latitude: 43.6772, longitude: -79.6306 },
  { name: 'Vancouver', station: '71892', latitude: 49.1947, longitude: -123.1839 },
  { name: 'Winnipeg', station: '71852', latitude: 49.91, longitude: -97.2399 },
];
type Airport = (typeof airports)[number];

// What a report says for each kind of weather. Thunder near the airport counts too.
const patterns: Record<Severe, RegExp> = { thunderstorm: / [+-]?(VC)?TS/, freezingRain: / [+-]?FZ(RA|DZ)/ };

async function download(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response.text();
}

// Regular (FM-15) and special (FM-16) reports, joined for each hour.
async function getReports({ station }: Airport): Promise<Map<string, string>> {
  const text = await download(`https://noaa-global-hourly-pds.s3.amazonaws.com/${YEAR}/${station}099999.csv`);
  const reports = new Map<string, string>();
  for (const line of text.split('\n')) {
    const hour = line.match(/^"[^"]*","(\d{4}-\d{2}-\d{2}T\d{2}):/)?.[1];
    const report = line.match(/(METAR|SPECI).*/)?.[0].split('RMK')[0];
    if (hour && report && /"FM-1[56]"/.test(line)) reports.set(hour, `${reports.get(hour) ?? ''} ${report}`);
  }
  return reports;
}

async function getConditions({ latitude, longitude }: Airport) {
  const query = new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude), start_date: `${YEAR}-01-01`, end_date: `${YEAR}-12-31`,
    hourly: 'weather_code,cape,precipitation,temperature_2m',
  });
  const { hourly } = JSON.parse(await download(`https://historical-forecast-api.open-meteo.com/v1/forecast?${query}`));
  // As in the app: the code and rain come with the end of the hour, and energy and cold are the worse of start and end.
  return (hourly.time as string[]).slice(0, -1).map((time, index) => ({
    hour: time.slice(0, 13),
    condition: readCondition({
      code: hourly.weather_code[index + 1], rainMm: hourly.precipitation[index + 1],
      capeJkg: Math.max(hourly.cape[index], hourly.cape[index + 1]), tempC: Math.min(hourly.temperature_2m[index], hourly.temperature_2m[index + 1]),
    }),
  }));
}

const percent = (part: number, whole: number) => (whole === 0 ? '-' : `${((100 * part) / whole).toFixed(0)}%`);

async function main() {
  const reportsLoading = Promise.all(airports.map(getReports));
  // One at a time, because the weather service refuses many large requests at once.
  const conditionsList = [];
  for (const airport of airports) conditionsList.push(await getConditions(airport));
  const reportsList = await reportsLoading;
  const all = conditionsList.map((conditions, index) => ({ conditions, reports: reportsList[index] }));
  console.log('| Warning | Hours warned | Right within an hour | Reported hours that got a warning |');
  console.log('| --- | --- | --- | --- |');
  for (const [kind, pattern] of Object.entries(patterns)) {
    const count = { warned: 0, right: 0, reported: 0, caught: 0 };
    for (const { reports, conditions } of all) {
      const isReported = (index: number) => pattern.test(reports.get(conditions[index]?.hour ?? '') ?? '');
      const isWarned = (index: number) => conditions[index]?.condition === kind;
      const isNear = (check: (index: number) => boolean, index: number) => [index - 1, index, index + 1].some(check);
      conditions.forEach(({ hour }, index) => {
        if (!reports.has(hour)) return;
        if (isWarned(index)) {
          count.warned += 1;
          if (isNear(isReported, index)) count.right += 1;
        }
        if (isReported(index)) {
          count.reported += 1;
          if (isNear(isWarned, index)) count.caught += 1;
        }
      });
    }
    const { warned, right, reported, caught } = count;
    console.log(`| ${kind} | ${warned} | ${percent(right, warned)} | ${caught} of ${reported} (${percent(caught, reported)}) |`);
  }
}

void main();
