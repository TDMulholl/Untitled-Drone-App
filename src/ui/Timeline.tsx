import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { strings } from '../strings/en';
import type { Day } from './days';
import { SPACE, Words } from './kit';
import { levelColors, useColors } from './theme';

// Fourteen days side by side. Each hour is one coloured bar, and night bars are shorter.
export function Timeline({ days, onSelect }: { days: Day[]; onSelect: (dayIndex: number) => void }) {
  const colors = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row} contentContainerStyle={styles.content}>
      {days.map((day, dayIndex) => (
        <Pressable
          key={day.dayKey} accessibilityRole="button" accessibilityLabel={strings.forecast.showDay(day.title)} onPress={() => onSelect(dayIndex)}
          style={[styles.day, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Words kind="muted">{day.title}</Words>
          <View style={styles.bars}>
            {day.hours.map(({ assessment }) => (
              <View
                key={assessment.time}
                style={[styles.bar, { backgroundColor: levelColors[assessment.level].back, height: assessment.isDaylight ? 26 : 12 }]}
              />
            ))}
          </View>
          {day.isLowConfidence && <Words kind="muted">{strings.forecast.lowConfidence}</Words>}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexGrow: 0 },
  content: { gap: SPACE / 2, paddingHorizontal: SPACE },
  day: { minHeight: 62, minWidth: 112, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 8, gap: 4 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 26 },
  bar: { width: 4 },
});
