import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';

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

interface HourItem extends DayHour {
  dayIndex: number;
  title: string; // the day
}

const HOUR_WIDTH = 54;
const text = strings.now;

// All hours in one row. The date above follows the hours in view, and the arrows move the choice by a day.
export function HourPicker({ days, selectedIndex, onSelect }: HourPickerProps) {
  const colors = useColors();
  const levelColors = useLevelColors();
  const { showMarks } = useSavedData().saved.accessibility;
  const list = useRef<FlatList<HourItem>>(null);
  const isScrolledByHand = useRef(false);
  const tappedIndex = useRef<number | null>(null);
  // The hour that names the day: the chosen hour, or the first one in view after a swipe.
  const [view, setView] = useState({ selectedIndex, hourIndex: selectedIndex });
  if (view.selectedIndex !== selectedIndex) setView({ selectedIndex, hourIndex: selectedIndex });

  const hours = useMemo(() => days.flatMap((day, dayIndex) => day.hours.map((hour): HourItem => ({ ...hour, dayIndex, title: day.title }))), [days]);
  const { dayIndex } = hours[Math.min(view.hourIndex, hours.length - 1)];
  const day = days[dayIndex];
  const lastDay = days.length - 1;

  const scrollTo = (hourIndex: number) => {
    isScrolledByHand.current = false;
    list.current?.scrollToOffset({ offset: hourIndex * HOUR_WIDTH, animated: false });
  };
  // The time can also be picked on the time bar, so the picked hour is brought into view. A tapped hour is there already.
  useEffect(() => {
    if (tappedIndex.current !== selectedIndex) scrollTo(selectedIndex);
    tappedIndex.current = null;
  }, [selectedIndex]);

  const reportFirstHour = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!isScrolledByHand.current) return;
    const hourIndex = Math.min(hours.length - 1, Math.max(0, Math.round(nativeEvent.contentOffset.x / HOUR_WIDTH)));
    // The page is drawn again only when the day changes.
    if (hours[hourIndex].dayIndex !== dayIndex) setView({ selectedIndex, hourIndex });
  };

  // Keeps the same time of day, so days are easy to compare.
  const goToDay = (target: number) => {
    const { clock } = hours[selectedIndex];
    const start = hours.findIndex((hour) => hour.dayIndex === target);
    const sameTime = days[target].hours.findIndex((hour) => hour.clock === clock);
    const hourIndex = start + Math.max(0, sameTime);
    onSelect(hourIndex);
    // The chosen hour can be on that day already, after a swipe away from it.
    setView({ selectedIndex: hourIndex, hourIndex });
    scrollTo(hourIndex);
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
        ref={list} testID="hour-buttons" horizontal data={hours} extraData={`${selectedIndex} ${colors.page} ${showMarks}`}
        keyExtractor={({ assessment }) => assessment.time} showsHorizontalScrollIndicator={false}
        initialScrollIndex={selectedIndex} initialNumToRender={16} scrollEventThrottle={32} onScroll={reportFirstHour}
        onScrollBeginDrag={() => { isScrolledByHand.current = true; }}
        getItemLayout={(_data, index) => ({ length: HOUR_WIDTH, offset: HOUR_WIDTH * index, index })}
        renderItem={({ item: { assessment, clock, title }, index }) => {
          const { back, text: textColor } = levelColors[assessment.level];
          const isSelected = index === selectedIndex;
          return (
            <Pressable
              accessibilityRole="button" accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${title} ${clock}, ${strings.levels[assessment.level]}`}
              onPress={() => {
                tappedIndex.current = index;
                onSelect(index);
              }}
              style={[styles.hour, { backgroundColor: back, borderColor: isSelected ? colors.text : back }]}
            >
              <Text style={[styles.clock, { color: textColor }]}>{index === 0 ? text.currentHour : clock}</Text>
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
