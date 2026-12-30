import { memo, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import {
  Animated, FlatList, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';

import type { MeasureLevel } from '../core/assess';
import type { LimitKey } from '../core/limits';
import type { UnitSettings } from '../core/units';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import type { Day, DayHour } from './days';
import { levelLabel, measureName, shownLevel } from './condition';
import { formatBare, formatMeasure, unitName } from './describe';
import { Words } from './kit';
import { hasColor } from './levelColors';
import { PICKED_BAR_SPACE } from './OpenHourBar';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors, useLevelColors } from './theme';

const TIME_WIDTH = 47;
const MARK_WIDTH = 12;
const ROW_HEIGHT = 38;
const TITLE_HEIGHT = 40;

const text = strings.forecast;

type ColumnName = keyof typeof text.columns;

// The heading holds the unit, so the values can be short. All columns fit a 400 point wide phone.
const columns: { name: ColumnName; width: number; spoken: string; unit: (units: UnitSettings) => string }[] = [
  { name: 'wind', width: 36, spoken: strings.measures.wind, unit: (units) => unitName('wind', units) },
  { name: 'gust', width: 38, spoken: strings.measures.gust, unit: (units) => unitName('gust', units) },
  { name: 'temperature', width: 36, spoken: strings.measures.tempLow, unit: (units) => unitName('tempLow', units) },
  { name: 'rainChance', width: 34, spoken: strings.measures.rainChance, unit: () => '%' },
  { name: 'rainAmount', width: 37, spoken: strings.measures.rainAmount, unit: (units) => unitName('rainAmount', units) },
  { name: 'cloud', width: 38, spoken: strings.cloud, unit: () => '%' },
  { name: 'visibility', width: 37, spoken: strings.measures.visibility, unit: (units) => unitName('visibility', units) },
  { name: 'satellites', width: 33, spoken: strings.measures.satellites, unit: () => '' },
  { name: 'kp', width: 26, spoken: strings.measures.kp, unit: () => '' },
  { name: 'answer', width: 38, spoken: text.goodToFly, unit: () => '' },
];

// One width per column for the heading and every row, so the edges always line up. Spare room is shared equally.
export function columnWidths(tableWidth: number, scale: number, showMarks: boolean): Record<ColumnName, number> {
  const smallest = columns.map(({ width }) => Math.ceil((width + (showMarks ? MARK_WIDTH : 0)) * scale));
  const used = Math.ceil(TIME_WIDTH * scale) + smallest.reduce((total, width) => total + width, 0);
  const extra = Math.max(0, Math.floor((tableWidth - used) / columns.length));
  return Object.fromEntries(columns.map(({ name }, index) => [name, smallest[index] + extra])) as Record<ColumnName, number>;
}

type Row = { kind: 'title'; key: string; day: Day } | { kind: 'hour'; key: string; hour: DayHour };

export interface DayTableHandle {
  scrollToHour: (hourIndex: number) => void;
}

interface Cell {
  value: string;
  spoken: string; // with the unit
  name?: string; // instead of the name of the column
  note?: string; // a small second line
  levelText?: string;
  level?: MeasureLevel; // left out for values that are only shown
}

function makeCells({ assessment, weather }: DayHour, units: UnitSettings): Record<ColumnName, Cell> {
  const cell = (key: LimitKey): Cell => {
    const { value, level } = assessment.measures[key];
    if (value === null) return { value: '?', spoken: strings.levels.none, level };
    return { value: formatBare(key, value, units), spoken: formatMeasure(key, value, units), level };
  };
  const { condition } = assessment;
  const rain: Cell = {
    ...cell('rainAmount'), level: shownLevel('rainAmount', assessment), levelText: levelLabel('rainAmount', assessment), name: measureName('rainAmount', assessment),
    note: condition === null || condition === 'dry' || condition === 'rain' ? undefined : strings.shortConditions[condition],
  };
  const hasProblem = ({ level }: Cell) => level !== 'green' && level !== 'off';
  const cloud = weather.cloudPct === null ? null : String(Math.round(weather.cloudPct));
  return {
    wind: cell('wind'), gust: cell('gust'), temperature: [cell('tempLow'), cell('tempHigh')].find(hasProblem) ?? cell('tempLow'),
    rainChance: cell('rainChance'), rainAmount: rain,
    cloud: cloud === null ? { value: '?', spoken: strings.levels.none, level: 'none' } : { value: cloud, spoken: `${cloud}%` },
    visibility: cell('visibility'), satellites: cell('satellites'), kp: cell('kp'),
    answer: { value: text.shortAnswers[assessment.level], spoken: text.answers[assessment.level], level: assessment.level },
  };
}

// Moves a cell along with sideways scrolling, so it stays at the left edge.
const pinned = (sideways: Animated.Value) => ({ transform: [{ translateX: sideways }] });

function TimeCell({ label, width, sideways, isPicked = false }: { label: string; width: number; sideways: Animated.Value; isPicked?: boolean }) {
  const colors = useColors();
  return (
    <Animated.View testID="time-cell" style={[styles.time, { width, backgroundColor: isPicked ? colors.text : colors.timeColumn, borderColor: isPicked ? colors.text : colors.accent }, pinned(sideways)]}>
      <Text numberOfLines={1} style={[styles.timeText, { color: isPicked ? colors.page : colors.text }]}>{label}</Text>
    </Animated.View>
  );
}

interface RowProps {
  height: number;
  timeWidth: number;
  widths: Record<ColumnName, number>;
  sideways: Animated.Value;
}

interface HourRowProps extends RowProps {
  hour: DayHour;
  units: UnitSettings;
  showMarks: boolean;
  isPicked: boolean;
  onPick: (time: string) => void;
}

const HourRow = memo(function HourRow({ hour, units, showMarks, isPicked, onPick, height, timeWidth, widths, sideways }: HourRowProps) {
  const colors = useColors();
  const levelColors = useLevelColors();
  const cells = makeCells(hour, units);
  const isNight = !hour.assessment.isDaylight;
  const label = [
    isNight ? `${hour.clock}, ${text.night}` : hour.clock,
    ...columns.map(({ name, spoken }) => {
      const { level, levelText, name: cellName = spoken } = cells[name];
      const problem = name !== 'answer' && (level === 'yellow' || level === 'red') ? `, ${levelText ?? strings.levels[level]}` : '';
      return `${cellName} ${cells[name].spoken}${problem}`;
    }),
  ].join(', ');
  return (
    <Tappable
      accessibilityRole="button" accessibilityLabel={label} accessibilityHint={text.pickHour} accessibilityState={{ selected: isPicked }}
      onPress={() => onPick(hour.assessment.time)}
      style={[styles.row, { height, borderColor: colors.line, backgroundColor: isNight ? colors.night : colors.card }]}
    >
      <TimeCell label={hour.clock} width={timeWidth} sideways={sideways} isPicked={isPicked} />
      {columns.map(({ name }) => {
        const { value, level, note } = cells[name];
        // Good values stay plain, so problems stand out.
        const isColored = hasColor(level) && (level !== 'green' || name === 'answer');
        const mark = showMarks && level && name !== 'answer' ? text.marks[level] : '';
        return (
          <View key={name} testID={`cell-${name}`} style={[styles.cellBox, { width: widths[name] }, isColored && { backgroundColor: levelColors[level].back }]}>
            <Text numberOfLines={1} style={[styles.cell, { color: isColored ? levelColors[level].text : colors.text }]}>{`${value}${mark}`}</Text>
            {note !== undefined && <Text numberOfLines={1} style={[styles.unit, { color: isColored ? levelColors[level].text : colors.text }]}>{note}</Text>}
          </View>
        );
      })}
      {isPicked && <View testID="picked-row" pointerEvents="none" style={[styles.picked, { borderColor: colors.text }]} />}
    </Tappable>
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
  pickedTime: string | null; // the hour that is marked
  onPick: (time: string) => void;
  ref?: Ref<DayTableHandle>;
}

// One long list for all days, so only the visible rows are drawn.
export const DayTable = memo(function DayTable({ days, units, onTopHour, pickedTime, onPick, ref }: DayTableProps) {
  const colors = useColors();
  const { showMarks } = useSavedData().saved.accessibility;
  const { width: tableWidth, fontScale } = useWindowDimensions();
  const list = useRef<FlatList<Row>>(null);
  const isScrolledByHand = useRef(false);
  const [sideways] = useState(() => new Animated.Value(0));
  const scale = Math.max(1, fontScale);
  const rowHeight = ROW_HEIGHT * scale;
  const titleHeight = TITLE_HEIGHT * scale;
  const timeWidth = Math.ceil(TIME_WIDTH * scale);
  const widths = useMemo(() => columnWidths(tableWidth, scale, showMarks), [tableWidth, scale, showMarks]);
  const fullWidth = Object.values(widths).reduce((total, width) => total + width, timeWidth);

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
      horizontal style={styles.table} contentContainerStyle={{ width: Math.max(tableWidth, fullWidth) }}
      scrollEventThrottle={16} onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: sideways } } }], { useNativeDriver: true })}
    >
      <View style={styles.table}>
        <View testID="table-header" style={[styles.row, { height: rowHeight, borderColor: colors.line, backgroundColor: colors.card }]}>
          <TimeCell label={text.time} width={timeWidth} sideways={sideways} />
          {columns.map(({ name, unit }) => (
            <View key={name} testID={`cell-${name}`} style={[styles.cellBox, { width: widths[name] }]}>
              <Text numberOfLines={1} style={[styles.cell, styles.columnName, { color: colors.text }]}>{text.columns[name]}</Text>
              {unit(units) !== '' && <Text numberOfLines={1} style={[styles.unit, { color: colors.muted }]}>{unit(units)}</Text>}
            </View>
          ))}
        </View>
        <FlatList
          ref={list} testID="hour-list" data={rows} keyExtractor={(row) => row.key} initialNumToRender={26} windowSize={7}
          extraData={pickedTime} contentContainerStyle={pickedTime !== null && { paddingBottom: PICKED_BAR_SPACE }} stickyHeaderIndices={titleRows} scrollEventThrottle={32} onScroll={reportTopHour}
          onScrollBeginDrag={() => { isScrolledByHand.current = true; }}
          getItemLayout={(_data, index) => ({
            index, offset: offsets[index], length: rows[index].kind === 'title' ? titleHeight : rowHeight,
          })}
          renderItem={({ item }) => (item.kind === 'title'
            ? <DayTitle day={item.day} height={titleHeight} sideways={sideways} />
            : <HourRow hour={item.hour} units={units} showMarks={showMarks} isPicked={item.hour.assessment.time === pickedTime} onPick={onPick} height={rowHeight} timeWidth={timeWidth} widths={widths} sideways={sideways} />)}
        />
      </View>
    </Animated.ScrollView>
  );
});

const styles = StyleSheet.create({
  table: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  time: { height: '100%', justifyContent: 'center', borderRightWidth: 2, zIndex: 1 },
  timeText: { textAlign: 'center', ...TEXT.note, fontWeight: '700' },
  cellBox: { height: '100%', justifyContent: 'center' },
  cell: { textAlign: 'center', ...TEXT.note },
  columnName: { ...TEXT.small, fontWeight: '600' },
  unit: { textAlign: 'center', ...TEXT.tiny },
  picked: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderTopWidth: 3, borderBottomWidth: 3 },
  title: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
});
