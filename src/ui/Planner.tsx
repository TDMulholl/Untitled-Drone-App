import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Settings } from '../core/assess';
import { hasAvailableTimes } from '../core/availableTimes';
import { localTime } from '../core/localTime';
import { planDays, type DayPlan } from '../core/planner';
import type { PlaceForecast } from '../data/forecastService';
import type { Place } from '../data/placeSearch';
import { strings } from '../strings/en';
import { IconButton } from './IconButton';
import { Card, SPACE, Words } from './kit';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors, useLevelColors } from './theme';

const text = strings.planner;
const WEEK = 7;
const DAY_MS = 24 * 3600_000;
const MAX_SCALE = 1.1; // the squares are small, so their text grows only a little

interface PlannedDay {
  key: string; // such as 2027-01-02
  weekday: string;
  date: string; // such as 2 Jan
  day: number;
}

// The days from the first one on. Noon in UTC is always inside the day that is meant.
function listDays(firstKey: string): PlannedDay[] {
  const noon = Date.parse(`${firstKey}T12:00:00Z`);
  return Array.from({ length: 2 * WEEK }, (_unused, index) => {
    const { dayKey, weekday, day, month } = localTime(new Date(noon + index * DAY_MS).toISOString(), 'UTC');
    return { key: dayKey, weekday, day, date: `${day} ${strings.forecast.months[month - 1]}` };
  });
}

interface SquareProps {
  place: string;
  day: PlannedDay;
  plan: DayPlan;
  timezone: string;
  onOpen: (time: string) => void;
}

function Square({ place, day, plan, timezone, onOpen }: SquareProps) {
  const colors = useColors();
  const levelColors = useLevelColors();
  // A day without any time to fly is plain, because the weather is not the reason.
  const { back, text: front } = plan.level === 'none' ? { back: colors.border, text: colors.text } : levelColors[plan.level];
  const look = [styles.square, { backgroundColor: back }];
  const where = `${place}, ${day.weekday} ${day.date}`;
  if (!('start' in plan)) {
    return (
      <View accessible accessibilityLabel={`${where}, ${plan.level === 'red' ? text.noWindow : text.noTime}`} style={look}>
        <Text maxFontSizeMultiplier={MAX_SCALE} style={[styles.length, { color: front }]}>–</Text>
      </View>
    );
  }
  const { clock } = localTime(plan.start, timezone);
  return (
    <Tappable
      accessibilityRole="button" accessibilityLabel={`${where}, ${strings.levels[plan.level]}, ${clock}, ${text.length(plan.minutes)}`} accessibilityHint={text.open}
      onPress={() => onOpen(plan.start)} style={look}
    >
      <Text numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE} style={[styles.start, { color: front }]}>{clock}</Text>
      <Text numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE} adjustsFontSizeToFit style={[styles.length, { color: front }]}>{text.shortLength(plan.minutes)}</Text>
    </Tappable>
  );
}

interface PlannerProps {
  places: { place: Place; forecast: PlaceForecast | null | undefined }[]; // null without a usable forecast, undefined while loading
  settings: Settings;
  onOpen: (place: Place, time: string) => void;
}

// Places down the side and days across, with the longest flight window of each day.
export function Planner({ places, settings, onOpen }: PlannerProps) {
  const colors = useColors();
  const [week, setWeek] = useState(0);
  const rows = useMemo(() => places.map(({ place, forecast }) => ({
    place, forecast, plans: forecast ? planDays(forecast.steps, settings, forecast.weather.timezone) : null,
  })), [places, settings]);
  const firstKey = rows.flatMap(({ plans }) => (plans ? [...plans.keys()].slice(0, 1) : [])).sort()[0];
  const days = firstKey ? listDays(firstKey).slice(week * WEEK, (week + 1) * WEEK) : [];
  return (
    <Card testID="planner" style={styles.card}>
      {days.length > 0 && (
        <>
          <View style={styles.top}>
            <IconButton icon="chevron-left" label={text.firstWeek} color={colors.accent} disabled={week === 0} onPress={() => setWeek(0)} />
            <Words kind="heading" style={styles.dates}>{text.dates(days[0].date, days[days.length - 1].date)}</Words>
            <IconButton icon="chevron-right" label={text.secondWeek} color={colors.accent} disabled={week === 1} onPress={() => setWeek(1)} />
          </View>
          <View style={styles.row}>
            <View style={styles.name} />
            {days.map(({ key, weekday, day }) => (
              <Text key={key} maxFontSizeMultiplier={MAX_SCALE} style={[styles.day, { color: colors.text }]}>{`${weekday}\n${day}`}</Text>
            ))}
          </View>
        </>
      )}
      {rows.map(({ place, forecast, plans }) => {
        const [town] = place.name.split(',');
        return (
          <View key={place.id} testID={`plan-${place.id}`} style={styles.row}>
            <Text numberOfLines={2} maxFontSizeMultiplier={MAX_SCALE} style={[styles.name, { color: colors.text }]}>{town}</Text>
            {plans && forecast ? days.map((day) => (
              <Square
                key={day.key} place={town} day={day} plan={plans.get(day.key) ?? { level: 'none' }} timezone={forecast.weather.timezone}
                onOpen={(time) => onOpen(place, time)}
              />
            )) : <Words kind="muted" style={styles.missing}>{forecast === undefined ? strings.places.loading : strings.places.noForecast}</Words>}
          </View>
        );
      })}
      <Words kind="muted" style={styles.help}>{text.help(hasAvailableTimes(settings.availableTimes))}</Words>
    </Card>
  );
}

const GAP = 3;
const styles = StyleSheet.create({
  card: { paddingHorizontal: SPACE - 4, paddingTop: SPACE / 2, gap: GAP },
  top: { flexDirection: 'row', alignItems: 'center' },
  dates: { flex: 1, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  name: { width: 66, ...TEXT.small, fontWeight: '700' },
  day: { flex: 1, textAlign: 'center', ...TEXT.small, fontWeight: '600', paddingBottom: 2 },
  square: { flex: 1, minHeight: 50, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  start: { ...TEXT.tiny, fontWeight: '700' },
  length: TEXT.tiny,
  help: { marginTop: SPACE / 2 },
  missing: { flex: 1, minHeight: 50, textAlignVertical: 'center' },
});
