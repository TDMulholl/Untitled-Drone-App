import { StyleSheet, Text, View } from 'react-native';

import { strings } from '../strings/en';
import type { Day } from './days';
import { IconButton } from './IconButton';
import { SPACE, Words } from './kit';
import { useScreenSize } from './screenSize';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors } from './theme';

const text = strings.now;

interface DaySelectorProps {
  days: Day[];
  dayIndex: number;
  note?: string; // under the date
  isAtNow: boolean;
  onDay: (dayIndex: number) => void;
  onNow: () => void;
}

// The date with arrows, and a way back to the current hour.
export function DaySelector({ days, dayIndex, note, isAtNow, onDay, onNow }: DaySelectorProps) {
  const colors = useColors();
  const { title } = days[dayIndex];
  const lastDay = days.length - 1;
  const arrow = (icon: 'page-first' | 'chevron-left' | 'chevron-right' | 'page-last', label: string, target: number, isOff: boolean) => (
    <IconButton icon={icon} label={label} color={colors.accent} disabled={isOff} onPress={() => onDay(target)} />
  );
  // Between the arrows of a small screen, or with large text, the button goes under the date.
  const { isShort, isNarrow, isTight: isSmall } = useScreenSize();
  // Beside the button, a small phone has room for the date alone.
  const isTight = !isAtNow && !isNarrow && isSmall;
  const nowButton = !isAtNow && (
    <Tappable
      accessibilityRole="button" accessibilityLabel={text.backToNow} hitSlop={6} onPress={onNow}
      style={[styles.now, { borderColor: colors.accent, backgroundColor: colors.control }]}
    >
      <Text maxFontSizeMultiplier={1.3} style={[styles.nowText, { color: colors.accent }]}>{text.currentHour}</Text>
    </Tappable>
  );
  return (
    <View testID="day-selector" style={[styles.row, isShort && styles.shortRow]}>
      {arrow('page-first', text.days.first, 0, dayIndex === 0)}
      {arrow('chevron-left', text.days.previous, dayIndex - 1, dayIndex === 0)}
      <View style={styles.date} accessibilityLiveRegion="polite">
        <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.dayName, { color: colors.text }]}>
          {dayIndex === 0 && !isTight ? text.today(title) : title}
        </Text>
        {note !== undefined && <Words kind="muted" style={styles.note}>{note}</Words>}
        {isNarrow && nowButton}
      </View>
      {!isNarrow && nowButton}
      {arrow('chevron-right', text.days.next, dayIndex + 1, dayIndex === lastDay)}
      {arrow('page-last', text.days.last, lastDay, dayIndex === lastDay)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  shortRow: { marginVertical: -4 },
  date: { flex: 1, alignItems: 'center' },
  dayName: { ...TEXT.body, fontWeight: '600', textAlign: 'center' },
  note: TEXT.small,
  now: { minHeight: 34, borderRadius: 17, borderWidth: 1, paddingHorizontal: SPACE - 2, justifyContent: 'center' },
  nowText: { ...TEXT.note, fontWeight: '700' },
});
