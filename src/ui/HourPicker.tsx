import { FlatList, Pressable, StyleSheet, Text } from 'react-native';

import type { Assessment } from '../core/assess';
import { localTime } from '../core/localTime';
import { strings } from '../strings/en';
import { levelColors, useColors } from './theme';

interface HourPickerProps {
  assessments: Assessment[];
  timezone: string;
  selectedIndex: number;
  onSelect: (index: number) => void;
}

const HOUR_WIDTH = 64;

export function HourPicker({ assessments, timezone, selectedIndex, onSelect }: HourPickerProps) {
  const colors = useColors();
  return (
    <FlatList
      horizontal data={assessments} extraData={`${selectedIndex} ${colors.page}`} keyExtractor={(hour) => hour.time}
      getItemLayout={(_data, index) => ({ length: HOUR_WIDTH, offset: HOUR_WIDTH * index, index })}
      showsHorizontalScrollIndicator={false}
      renderItem={({ item, index }) => {
        const { weekday, clock } = localTime(item.time, timezone);
        const isSelected = index === selectedIndex;
        return (
          <Pressable
            accessibilityRole="button" accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${weekday} ${clock}, ${strings.levels[item.level]}`}
            onPress={() => onSelect(index)}
            style={[styles.hour, { backgroundColor: colors.card, borderColor: isSelected ? colors.accent : colors.border }, isSelected && styles.selected]}
          >
            <Text style={[styles.day, { color: colors.muted }]}>{index === 0 ? strings.now.currentHour : weekday}</Text>
            <Text style={[styles.clock, { color: colors.text }]}>{clock}</Text>
            <Text style={[styles.bar, { backgroundColor: levelColors[item.level].back, color: levelColors[item.level].text }]}>
              {strings.marks[item.level]}
            </Text>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  hour: { width: HOUR_WIDTH - 6, marginRight: 6, minHeight: 64, borderRadius: 10, borderWidth: 1, alignItems: 'center', paddingTop: 6, overflow: 'hidden' },
  selected: { borderWidth: 3, paddingTop: 4 },
  day: { fontSize: 13 },
  clock: { fontSize: 15, fontWeight: '600' },
  bar: { alignSelf: 'stretch', marginTop: 4, paddingVertical: 1, textAlign: 'center', fontSize: 13, fontWeight: '800' },
});
