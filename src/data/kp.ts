import { requestText, SourceError, type Fetcher } from './http';

export interface KpForecast {
  blocks: { start: string; value: number }[]; // three hours each
  days: { date: string; value: number }[]; // such as 2027-01-02, in UTC
}

const BLOCK_MS = 3 * 3600_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseBlocks(text: string): KpForecast['blocks'] {
  const issued = text.match(/:Issued:\s+(\d{4})\s+(\w{3})/);
  const header = text.match(/^\s*((?:[A-Z][a-z]{2} \d{2}\s*){3})$/m);
  if (!issued || !header) return [];
  const issuedYear = Number(issued[1]);
  const issuedMonth = MONTHS.indexOf(issued[2]);
  const dayStarts = [...header[1].matchAll(/([A-Z][a-z]{2}) (\d{2})/g)].map(([, monthName, day]) => {
    const month = MONTHS.indexOf(monthName);
    // Days after New Year belong to the next year.
    return Date.UTC(month < issuedMonth ? issuedYear + 1 : issuedYear, month, Number(day));
  });
  const blocks: KpForecast['blocks'] = [];
  for (const [, hour, rest] of text.matchAll(/^(\d{2})-\d{2}UT\s+(.+)$/gm)) {
    // Storm levels such as "(G1)" can follow a value.
    const values = rest.replace(/\(G\d\)/g, ' ').trim().split(/\s+/).map(Number);
    dayStarts.forEach((dayStart, index) => {
      const value = values[index];
      if (Number.isFinite(value)) {
        blocks.push({ start: new Date(dayStart + Number(hour) * 3600_000).toISOString(), value });
      }
    });
  }
  return blocks;
}

function parseDays(text: string): KpForecast['days'] {
  return [...text.matchAll(/^(\d{4}) (\w{3}) (\d{2})\s+\d+\s+\d+\s+(\d+)/gm)].map(([, year, month, day, value]) => ({
    date: new Date(Date.UTC(Number(year), MONTHS.indexOf(month), Number(day))).toISOString().slice(0, 10),
    value: Number(value),
  }));
}

export function parseKp(threeDayText: string, outlookText: string): KpForecast {
  return { blocks: parseBlocks(threeDayText), days: parseDays(outlookText) };
}

export async function fetchKp(fetcher?: Fetcher): Promise<KpForecast> {
  const [threeDay, outlook] = await Promise.allSettled([
    requestText('https://services.swpc.noaa.gov/text/3-day-geomag-forecast.txt', fetcher),
    requestText('https://services.swpc.noaa.gov/text/27-day-outlook.txt', fetcher),
  ]);
  if (threeDay.status === 'rejected' && outlook.status === 'rejected') throw threeDay.reason;
  const readable = (result: PromiseSettledResult<string>) => (result.status === 'fulfilled' ? result.value : '');
  const kp = parseKp(readable(threeDay), readable(outlook));
  if (kp.blocks.length + kp.days.length === 0) throw new SourceError('badData', 'No Kp values found');
  return kp;
}

export function kpAt(kp: KpForecast, time: string): { value: number; daily: boolean } | null {
  const moment = Date.parse(time);
  const block = kp.blocks.find(({ start }) => moment >= Date.parse(start) && moment < Date.parse(start) + BLOCK_MS);
  if (block) return { value: block.value, daily: false };
  const date = new Date(moment).toISOString().slice(0, 10);
  const day = kp.days.find((entry) => entry.date === date);
  return day ? { value: day.value, daily: true } : null;
}
