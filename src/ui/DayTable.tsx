import { memo, useImperativeHandle, useMemo, useRef, type Ref } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { LimitKey } from '../core/limits';
import type { Level } from '../core/types';
import type { UnitSettings } from '../core/units';
import { strings } from '../strings/en';
import type { Day, DayHour } from './days';
import { formatMeasure } from './describe';
import { Words } from './kit';
import { levelColors, useColors } from './theme';

const COLUMN_WIDTH = 84;
const ROW_HEIGHT = 40;
const TITLE_HEIGHT = 44;

const text = strings.forecast;
const headings = [
  text.hour, strings.measures.wind, strings.measures.gust, strings.measures.tempLow, strings.measures.rainChance,
  strings.measures.rainAmount, strings.cloud, strings.measures.visibility, strings.measures.satellites, strings.measures.kp,
  text.goodToFly,
];

type Row = { kind: 'title'; key: string; day: Day } | { kind: 'hour'; key: string; hour: DayHour };

export interface DayTableHandle {
  scrollToDay: (dayIndex: number) => void;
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

const HourRow = memo(function HourRow({ hour, units, height }: { hour: DayHour; units: UnitSettings; height: number }) {
  const colors = useColors();
  const cells = makeCells(hour, units);
  const isNight = !hour.assessment.isDaylight;
  const label = [
    isNight ? `${hour.clock}, ${text.night}` : hour.clock,
    ...cells.map(({ value }, index) => `${headings[index + 1]} ${value}`),
  ].join(', ');
  return (
    <View accessible accessibilityLabel={label} style={[styles.row, { height, backgroundColor: isNight ? colors.border : colors.card }]}>
      <Text numberOfLines={1} style={[styles.cell, styles.hour, { color: colors.text }]}>{hour.clock}</Text>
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

function DayTitle({ day, height }: { day: Day; height: number }) {
  return (
    <View style={[styles.title, { height }]}>
      <Words kind="heading">{day.title}</Words>
      {day.isLowConfidence && <Words kind="warning">{text.lowConfidence}</Words>}
    </View>
  );
}

// One long list for all days, so only the visible rows are drawn.
export function DayTable({ days, units, ref }: { days: Day[]; units: UnitSettings; ref?: Ref<DayTableHandle> }) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const list = useRef<FlatList<Row>>(null);
  const scale = Math.max(1, fontScale);
  const rowHeight = ROW_HEIGHT * scale;
  const titleHeight = TITLE_HEIGHT * scale;

  const { rows, offsets, dayStarts } = useMemo(() => {
    const allRows: Row[] = [];
    const starts: number[] = [];
    for (const day of days) {
      starts.push(allRows.length);
      allRows.push({ kind: 'title', key: day.dayKey, day });
      for (const hour of day.hours) allRows.push({ kind: 'hour', key: hour.assessment.time, hour });
    }
    let offset = 0;
    const rowOffsets = allRows.map((row) => {
      const start = offset;
      offset += row.kind === 'title' ? titleHeight : rowHeight;
      return start;
    });
    return { rows: allRows, offsets: rowOffsets, dayStarts: starts };
  }, [days, rowHeight, titleHeight]);

  useImperativeHandle(ref, () => ({
    scrollToDay: (dayIndex) => list.current?.scrollToIndex({ index: dayStarts[dayIndex], animated: true }),
  }), [dayStarts]);

  return (
    <ScrollView horizontal style={styles.table} contentContainerStyle={{ width: COLUMN_WIDTH * scale * headings.length }}>
      <View style={styles.table}>
        <View testID="table-header" style={[styles.row, { minHeight: rowHeight, borderBottomWidth: 1, borderColor: colors.border }]}>
          {headings.map((heading) => <Text key={heading} style={[styles.cell, styles.hour, { color: colors.muted }]}>{heading}</Text>)}
        </View>
        <FlatList
          ref={list} data={rows} keyExtractor={(row) => row.key} initialNumToRender={26} windowSize={7}
          getItemLayout={(_data, index) => ({
            index, offset: offsets[index], length: rows[index].kind === 'title' ? titleHeight : rowHeight,
          })}
          renderItem={({ item }) => (item.kind === 'title'
            ? <DayTitle day={item.day} height={titleHeight} />
            : <HourRow hour={item.hour} units={units} height={rowHeight} />)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  table: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  cellBox: { flex: 1, height: '100%', justifyContent: 'center' },
  cell: { flex: 1, textAlign: 'center', textAlignVertical: 'center', fontSize: 14 },
  hour: { fontWeight: '600' },
  title: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
});
