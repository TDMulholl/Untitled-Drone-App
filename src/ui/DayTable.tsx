import { memo, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import {
  Animated, FlatList, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';

import type { LimitKey } from '../core/limits';
import type { Level } from '../core/types';
import type { UnitSettings } from '../core/units';
import { strings } from '../strings/en';
import type { Day, DayHour } from './days';
import { formatMeasure } from './describe';
import { Words } from './kit';
import { levelColors, useColors } from './theme';

const TIME_WIDTH = 68;
const COLUMN_WIDTH = 84;
const ROW_HEIGHT = 40;
const TITLE_HEIGHT = 44;

const text = strings.forecast;
const headings = [
  strings.measures.wind, strings.measures.gust, text.temperature, strings.measures.rainChance,
  strings.measures.rainAmount, strings.cloud, strings.measures.visibility, strings.measures.satellites, strings.measures.kp,
  text.goodToFly,
];

type Row = { kind: 'title'; key: string; day: Day } | { kind: 'hour'; key: string; hour: DayHour };

export interface DayTableHandle {
  scrollToHour: (hourIndex: number) => void;
}

interface Cell {
  key: string;
  value: string;
  level: Level | null; // null for values that are only shown
}

function makeCells({ assessment, weather }: DayHour, units: UnitSettings): Cell[] {
  const cell = (key: LimitKey): Cell => {
    const { value, level } = assessment.measures[key];
    return { key, value: value === null ? strings.levels.none : formatMeasure(key, value, units) + text.marks[level], level };
  };
  const temperature = [cell('tempLow'), cell('tempHigh')].find(({ level }) => level !== 'green') ?? cell('tempLow');
  const cloud = weather.cloudPct === null ? strings.levels.none : `${Math.round(weather.cloudPct)}%`;
  return [
    cell('wind'), cell('gust'), temperature, cell('rainChance'), cell('rainAmount'),
    { key: 'cloud', value: cloud, level: weather.cloudPct === null ? 'none' : null },
    cell('visibility'), cell('satellites'), cell('kp'),
    { key: 'answer', value: text.answers[assessment.level], level: assessment.level },
  ];
}

// Moves a cell along with sideways scrolling, so it stays at the left edge.
const pinned = (sideways: Animated.Value) => ({ transform: [{ translateX: sideways }] });

function TimeCell({ label, width, sideways }: { label: string; width: number; sideways: Animated.Value }) {
  const colors = useColors();
  return (
    <Animated.View testID="time-cell" style={[styles.time, { width, backgroundColor: colors.timeColumn, borderColor: colors.accent }, pinned(sideways)]}>
      <Text numberOfLines={1} style={[styles.timeText, { color: colors.text }]}>{label}</Text>
    </Animated.View>
  );
}

interface RowProps {
  height: number;
  timeWidth: number;
  sideways: Animated.Value;
}

const HourRow = memo(function HourRow({ hour, units, height, timeWidth, sideways }: RowProps & { hour: DayHour; units: UnitSettings }) {
  const colors = useColors();
  const cells = makeCells(hour, units);
  const isNight = !hour.assessment.isDaylight;
  const label = [
    isNight ? `${hour.clock}, ${text.night}` : hour.clock,
    ...cells.map(({ value }, index) => `${headings[index]} ${value}`),
  ].join(', ');
  return (
    <View
      accessible accessibilityLabel={label}
      style={[styles.row, { height, borderColor: colors.line, backgroundColor: isNight ? colors.night : colors.card }]}
    >
      <TimeCell label={hour.clock} width={timeWidth} sideways={sideways} />
      {cells.map(({ key, value, level }) => {
        // Good values stay plain, so problems stand out.
        const isMarked = level !== null && (level !== 'green' || key === 'answer');
        return (
          <View key={key} style={[styles.cellBox, isMarked && { backgroundColor: levelColors[level].back }]}>
            <Text numberOfLines={1} style={[styles.cell, { color: isMarked ? levelColors[level].text : colors.text }]}>{value}</Text>
          </View>
        );
      })}
    </View>
  );
});

function DayTitle({ day, height, sideways }: { day: Day; height: number; sideways: Animated.Value }) {
  const colors = useColors();
  return (
    <View style={{ height, backgroundColor: colors.accent }}>
      <Animated.View style={[styles.title, { height }, pinned(sideways)]}>
        <Words kind="heading" style={{ color: colors.onAccent }}>{day.title}</Words>
        {day.isLowConfidence && <Words style={{ color: colors.onAccent }}>{text.lowConfidence}</Words>}
      </Animated.View>
    </View>
  );
}

interface DayTableProps {
  days: Day[];
  units: UnitSettings;
  onTopHour: (hourIndex: number) => void; // called when a finger scrolls the table
  ref?: Ref<DayTableHandle>;
}

// One long list for all days, so only the visible rows are drawn.
export const DayTable = memo(function DayTable({ days, units, onTopHour, ref }: DayTableProps) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const list = useRef<FlatList<Row>>(null);
  const isScrolledByHand = useRef(false);
  const [sideways] = useState(() => new Animated.Value(0));
  const scale = Math.max(1, fontScale);
  const rowHeight = ROW_HEIGHT * scale;
  const titleHeight = TITLE_HEIGHT * scale;
  const timeWidth = TIME_WIDTH * scale;

  const { rows, offsets, titleRows, hourRows } = useMemo(() => {
    const allRows: Row[] = [];
    const titles: number[] = [];
    const hours: number[] = []; // the row of each hour
    for (const day of days) {
      titles.push(allRows.length);
      allRows.push({ kind: 'title', key: day.dayKey, day });
      for (const hour of day.hours) {
        hours.push(allRows.length);
        allRows.push({ kind: 'hour', key: hour.assessment.time, hour });
      }
    }
    let offset = 0;
    const rowOffsets = allRows.map((row) => {
      const start = offset;
      offset += row.kind === 'title' ? titleHeight : rowHeight;
      return start;
    });
    return { rows: allRows, offsets: rowOffsets, titleRows: titles, hourRows: hours };
  }, [days, rowHeight, titleHeight]);

  // The day title stays at the top, so the first hour in view is just below it.
  useImperativeHandle(ref, () => ({
    scrollToHour: (hourIndex) => {
      isScrolledByHand.current = false;
      list.current?.scrollToOffset({ offset: offsets[hourRows[hourIndex]] - titleHeight, animated: false });
    },
  }), [offsets, hourRows, titleHeight]);

  const reportTopHour = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!isScrolledByHand.current) return;
    const top = nativeEvent.contentOffset.y + titleHeight - rowHeight / 2;
    onTopHour(Math.max(0, hourRows.findIndex((row) => offsets[row] >= top)));
  };

  return (
    <Animated.ScrollView
      horizontal style={styles.table} contentContainerStyle={{ width: timeWidth + COLUMN_WIDTH * scale * headings.length }}
      scrollEventThrottle={16} onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: sideways } } }], { useNativeDriver: true })}
    >
      <View style={styles.table}>
        <View testID="table-header" style={[styles.row, { height: rowHeight, borderColor: colors.line, backgroundColor: colors.card }]}>
          <TimeCell label={text.time} width={timeWidth} sideways={sideways} />
          {headings.map((heading) => <Text key={heading} style={[styles.cell, styles.columnName, { color: colors.muted }]}>{heading}</Text>)}
        </View>
        <FlatList
          ref={list} testID="hour-list" data={rows} keyExtractor={(row) => row.key} initialNumToRender={26} windowSize={7}
          stickyHeaderIndices={titleRows} scrollEventThrottle={32} onScroll={reportTopHour}
          onScrollBeginDrag={() => { isScrolledByHand.current = true; }}
          getItemLayout={(_data, index) => ({
            index, offset: offsets[index], length: rows[index].kind === 'title' ? titleHeight : rowHeight,
          })}
          renderItem={({ item }) => (item.kind === 'title'
            ? <DayTitle day={item.day} height={titleHeight} sideways={sideways} />
            : <HourRow hour={item.hour} units={units} height={rowHeight} timeWidth={timeWidth} sideways={sideways} />)}
        />
      </View>
    </Animated.ScrollView>
  );
});

const styles = StyleSheet.create({
  table: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  time: { height: '100%', justifyContent: 'center', borderRightWidth: 2, zIndex: 1 },
  timeText: { textAlign: 'center', fontSize: 16, fontWeight: '700' },
  cellBox: { flex: 1, height: '100%', justifyContent: 'center' },
  cell: { flex: 1, textAlign: 'center', textAlignVertical: 'center', fontSize: 14 },
  columnName: { fontWeight: '600' },
  title: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
});
