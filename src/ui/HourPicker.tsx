import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';

import type { Assessment } from '../core/assess';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { sameTimeOn, type Day, type DayHour } from './days';
import { DaySelector } from './DaySelector';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors, useLevelColors } from './theme';

interface HourPickerProps {
  days: Day[];
  selectedIndex: number; // counted from the start of the forecast
  nowLevel: Assessment['level']; // of the 15 minutes in progress, which can differ from the hour
  isAtNow: boolean;
  onSelect: (hourIndex: number) => void;
}

interface HourItem extends DayHour {
  dayIndex: number;
  title: string; // the day
}

const HOUR_WIDTH = 54;
const text = strings.now;

// All hours in one row. The date above follows the hours in view, and the arrows move the choice by a day.
export function HourPicker({ days, selectedIndex, nowLevel, isAtNow, onSelect }: HourPickerProps) {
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

  const goTo = (hourIndex: number) => {
    onSelect(hourIndex);
    // The hour can be the chosen one already, after a swipe away from it.
    setView({ selectedIndex: hourIndex, hourIndex });
    scrollTo(hourIndex);
  };

  return (
    <View>
      <DaySelector
        days={days} dayIndex={dayIndex} note={days[dayIndex].isLowConfidence ? strings.forecast.lowConfidence : undefined}
        isAtNow={isAtNow && dayIndex === 0} onDay={(target) => goTo(sameTimeOn(days, selectedIndex, target))} onNow={() => goTo(0)}
      />
      <FlatList
        ref={list} testID="hour-buttons" horizontal data={hours} extraData={`${selectedIndex} ${nowLevel} ${colors.page} ${showMarks}`}
        keyExtractor={({ assessment }) => assessment.time} showsHorizontalScrollIndicator={false}
        initialScrollIndex={selectedIndex} initialNumToRender={16} scrollEventThrottle={32} onScroll={reportFirstHour}
        onScrollBeginDrag={() => { isScrolledByHand.current = true; }}
        getItemLayout={(_data, index) => ({ length: HOUR_WIDTH, offset: HOUR_WIDTH * index, index })}
        renderItem={({ item: { assessment, clock, title }, index }) => {
          const level = index === 0 ? nowLevel : assessment.level;
          const { back, text: textColor } = levelColors[level];
          const isSelected = index === selectedIndex;
          return (
            <Tappable
              accessibilityRole="button" accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${title} ${clock}, ${strings.levels[level]}`}
              onPress={() => {
                tappedIndex.current = index;
                onSelect(index);
              }}
              style={[styles.hour, { backgroundColor: back, borderColor: isSelected ? colors.text : back }]}
            >
              <Text style={[styles.clock, { color: textColor }]}>{index === 0 ? text.currentHour : clock}</Text>
              {showMarks && <Text style={[styles.mark, { color: textColor }]}>{strings.marks[level]}</Text>}
            </Tappable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hour: { width: HOUR_WIDTH - 6, marginRight: 6, minHeight: 44, borderRadius: 10, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  clock: { ...TEXT.note, fontWeight: '700' },
  mark: { ...TEXT.small, fontWeight: '800' },
});
