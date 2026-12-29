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
