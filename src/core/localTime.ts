// Formatters are slow to create on phones, so one is kept for each time zone.
const formatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timezone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric',
    });
    formatters.set(timezone, formatter);
  }
  return formatter;
}

export interface LocalTime {
  dayKey: string; // such as 2027-01-02
  weekday: string;
  month: number;
  day: number;
  hour: number;
  clock: string; // such as 9:00
}

// The time on the clock at the place, whatever the phone's own time zone is.
export function localTime(time: string, timezone: string): LocalTime {
  const parts: Record<string, string> = {};
  for (const part of getFormatter(timezone).formatToParts(new Date(time))) parts[part.type] = part.value;
  const pad = (text: string) => text.padStart(2, '0');
  const hour = Number(parts.hour) % 24;
  return {
    dayKey: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
    weekday: parts.weekday,
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    clock: `${hour}:${pad(parts.minute)}`,
  };
}

function offsetSecondsAt(time: string, timezone: string): number {
  const { dayKey, clock } = localTime(time, timezone);
  const wallClock = Date.parse(`${dayKey}T${clock.padStart(5, '0')}:00Z`);
  return Math.round((wallClock - Date.parse(time)) / 60_000) * 60;
}

// Phones learn new clock rules only with a system update. British Columbia, for example, stopped changing
// its clocks in 2026. When the phone and the weather service disagree, the service's difference from UTC wins.
export function trustedTimezone(timezone: string, serviceOffsetSeconds: number | undefined, times: string[]): string {
  if (serviceOffsetSeconds === undefined || serviceOffsetSeconds % 3600 !== 0) return timezone;
  if (times.some((time) => offsetSecondsAt(time, timezone) === serviceOffsetSeconds)) return timezone;
  const hours = serviceOffsetSeconds / 3600;
  // These zone names have the opposite sign: Etc/GMT+7 is seven hours behind UTC.
  return `Etc/GMT${hours > 0 ? '-' : '+'}${Math.abs(hours)}`;
}
