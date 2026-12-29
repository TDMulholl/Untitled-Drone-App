import { useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import type { Day, DayHour } from './days';
import { IconButton } from './IconButton';
import { Words } from './kit';
import { useColors, useLevelColors } from './theme';

interface HourPickerProps {
  days: Day[];
  selectedIndex: number; // counted from the start of the forecast
  onSelect: (hourIndex: number) => void;
}

const HOUR_WIDTH = 54;
const text = strings.now;

// One day of hours at a time. The arrows move one day, or straight to the first or last day.
export function HourPicker({ days, selectedIndex, onSelect }: HourPickerProps) {
  const colors = useColors();
  const levelColors = useLevelColors();
  const { showMarks } = useSavedData().saved.accessibility;

  const dayStarts = days.map((_day, index) => days.slice(0, index).reduce((count, { hours }) => count + hours.length, 0));
  const dayIndex = dayStarts.findLastIndex((start) => start <= selectedIndex);
  const day = days[dayIndex];
  const positionInDay = selectedIndex - dayStarts[dayIndex];
  const lastDay = days.length - 1;

  // The time can also be picked on the time bar, so the picked hour is kept in view.
  const list = useRef<FlatList<DayHour>>(null);
  const firstShown = Math.max(0, positionInDay - 2);
  useEffect(() => {
    list.current?.scrollToOffset({ offset: firstShown * HOUR_WIDTH, animated: false });
  }, [firstShown]);

  // Keeps the same time of day, so days are easy to compare.
  const goToDay = (index: number) => {
    const sameTime = days[index].hours.findIndex(({ clock }) => clock === day.hours[positionInDay].clock);
    onSelect(dayStarts[index] + Math.max(0, sameTime));
  };
  const arrow = (icon: 'page-first' | 'chevron-left' | 'chevron-right' | 'page-last', label: string, target: number, isOff: boolean) => (
    <IconButton icon={icon} label={label} color={colors.accent} disabled={isOff} onPress={() => goToDay(target)} />
  );

  return (
    <View>
      <View style={styles.days}>
        {arrow('page-first', text.days.first, 0, dayIndex === 0)}
        {arrow('chevron-left', text.days.previous, dayIndex - 1, dayIndex === 0)}
        <View style={styles.title} accessibilityLiveRegion="polite">
          <Words kind="heading" style={styles.dayName}>{dayIndex === 0 ? text.today(day.title) : day.title}</Words>
          {day.isLowConfidence && <Words kind="muted" style={styles.note}>{strings.forecast.lowConfidence}</Words>}
        </View>
        {arrow('chevron-right', text.days.next, dayIndex + 1, dayIndex === lastDay)}
        {arrow('page-last', text.days.last, lastDay, dayIndex === lastDay)}
      </View>
      <FlatList
        ref={list} key={day.dayKey} horizontal data={day.hours} extraData={`${positionInDay} ${colors.page} ${showMarks}`}
        keyExtractor={({ assessment }) => assessment.time} showsHorizontalScrollIndicator={false}
        initialScrollIndex={firstShown}
        getItemLayout={(_data, index) => ({ length: HOUR_WIDTH, offset: HOUR_WIDTH * index, index })}
        renderItem={({ item: { assessment, clock }, index }) => {
          const { back, text: textColor } = levelColors[assessment.level];
          const isSelected = index === positionInDay;
          const isNow = dayIndex === 0 && index === 0;
          return (
            <Pressable
              accessibilityRole="button" accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${day.title} ${clock}, ${strings.levels[assessment.level]}`}
              onPress={() => onSelect(dayStarts[dayIndex] + index)}
              style={[styles.hour, { backgroundColor: back, borderColor: isSelected ? colors.text : back }]}
            >
              <Text style={[styles.clock, { color: textColor }]}>{isNow ? text.currentHour : clock}</Text>
              {showMarks && <Text style={[styles.mark, { color: textColor }]}>{strings.marks[assessment.level]}</Text>}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, alignItems: 'center' },
  dayName: { fontSize: 16, textAlign: 'center' },
  note: { fontSize: 12, lineHeight: 14 },
  hour: { width: HOUR_WIDTH - 6, marginRight: 6, minHeight: 44, borderRadius: 10, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  clock: { fontSize: 14, fontWeight: '700' },
  mark: { fontSize: 12, lineHeight: 14, fontWeight: '800' },
});
