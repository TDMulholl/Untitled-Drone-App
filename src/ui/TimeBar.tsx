import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';

import { strings } from '../strings/en';
import { describeMoment, type Day } from './days';
import { SPACE, Words } from './kit';
import type { LevelColors } from './levelColors';
import { useColors, useLevelColors } from './theme';

const MIN_HOURS_FOR_LABEL = 12;
const DAY_HOURS = 24;

interface TimeBarProps {
  days: Day[];
  hourIndex: number;
  onSelect: (hourIndex: number) => void;
  isBare?: boolean; // only the bar, for a page that shows the time elsewhere
  hasDayNames?: boolean;
}

// The colours of one day, up to the first hour of the next day, so the days join without a step.
function dayColors(days: Day[], dayIndex: number, levelColors: LevelColors): [string, string, ...string[]] {
  const { hours } = days[dayIndex];
  const following = days[dayIndex + 1]?.hours[0] ?? hours[hours.length - 1];
  return [...hours, following].map(({ assessment }) => levelColors[assessment.level].back) as [string, string, ...string[]];
}

// The whole forecast in one bar. Its colour at any point is the result at that time.
export function TimeBar({ days, hourIndex, onSelect, isBare = false, hasDayNames = true }: TimeBarProps) {
  const colors = useColors();
  const levelColors = useLevelColors();
  const [width, setWidth] = useState(0);
  const hourCount = days.reduce((count, { hours }) => count + hours.length, 0);
  const moment = describeMoment(days, hourIndex);

  const select = (index: number) => onSelect(Math.min(hourCount - 1, Math.max(0, index)));
  const touch = ({ nativeEvent }: GestureResponderEvent) => {
    if (width > 0) select(Math.floor((nativeEvent.locationX / width) * hourCount));
  };
  const step = ({ nativeEvent }: AccessibilityActionEvent) =>
    select(hourIndex + (nativeEvent.actionName === 'increment' ? DAY_HOURS : -DAY_HOURS));

  // The colours stay the same while the mark moves.
  const parts = useMemo(() => days.map(({ dayKey, hours }, dayIndex) => (
    <LinearGradient
      key={dayKey} testID="bar-day" colors={dayColors(days, dayIndex, levelColors)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
      style={[{ flex: hours.length }, dayIndex > 0 && styles.nextDay]}
    />
  )), [days, levelColors]);

  return (
    <View style={!isBare && [styles.box, { backgroundColor: colors.card, borderColor: colors.line }]}>
      {!isBare && <Words kind="heading">{moment}</Words>}
      <View
        testID="time-bar" accessible accessibilityRole="adjustable" accessibilityLabel={strings.forecast.bar} accessibilityValue={{ text: moment }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={step}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={touch} onResponderMove={touch}
        style={styles.touchArea}
      >
        {/* Touches must land on the area itself, because their position is counted from what was touched. */}
        <View pointerEvents="none">
          <View style={styles.bar}>{parts}</View>
          {hasDayNames && <View style={styles.labels}>
            {days.map(({ dayKey, title, hours }) => {
              const [weekday, day] = title.split(' ');
              return (
                <View key={dayKey} style={{ flex: hours.length }}>
                  {hours.length >= MIN_HOURS_FOR_LABEL && (
                    <Text maxFontSizeMultiplier={1.1} style={[styles.label, { color: colors.muted }]}>{`${weekday}\n${day}`}</Text>
                  )}
                </View>
              );
            })}
          </View>}
          <View style={[styles.mark, { left: `${((hourIndex + 0.5) / hourCount) * 100}%`, backgroundColor: colors.text, borderColor: colors.card }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderTopWidth: 1, paddingHorizontal: SPACE + 4, paddingTop: SPACE / 2, gap: 2 },
  touchArea: { paddingVertical: SPACE / 2 },
  bar: { flexDirection: 'row', height: 28, borderRadius: 6, overflow: 'hidden' },
  nextDay: { borderLeftWidth: 1, borderColor: '#FFFFFF' },
  labels: { flexDirection: 'row', paddingTop: 2 },
  label: { textAlign: 'center', fontSize: 10, lineHeight: 13 },
  mark: { position: 'absolute', top: -4, width: 8, height: 36, marginLeft: -4, borderRadius: 4, borderWidth: 2 },
});
