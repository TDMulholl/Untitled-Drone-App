import { Pressable, StyleSheet, Text } from 'react-native';

import type { MeasureLevel } from '../core/assess';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { hasColor } from './levelColors';
import { SPACE } from './kit';
import { useColors, useLevelColors } from './theme';

interface MeasureTileProps {
  name: string;
  value: string | null;
  level?: MeasureLevel; // left out for measures without limits
  note?: string;
  width: number;
  isLine?: boolean; // name and value side by side, in a low tile
  onPress: () => void;
}

// The whole tile has the colour of its result.
export function MeasureTile({ name, value, level, note, width, isLine = false, onPress }: MeasureTileProps) {
  const colors = useColors();
  const levelColors = useLevelColors();
  const { showMarks } = useSavedData().saved.accessibility;
  const { back, text } = hasColor(level) ? levelColors[level] : { back: colors.card, text: colors.text };
  const mark = showMarks && level !== undefined ? strings.forecast.marks[level] : '';
  const shownValue = value ?? strings.levels.none;
  const small = level === 'off' ? strings.levels.off : note;
  const label = [name, shownValue, level && strings.levels[level], note].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityHint={strings.now.openMeasure} onPress={onPress}
      style={({ pressed }) => [styles.tile, { width, backgroundColor: back, borderColor: hasColor(level) ? back : colors.line }, isLine && styles.line, pressed && styles.pressed]}
    >
      <Text numberOfLines={1} style={[styles.small, { color: text }]}>{name}</Text>
      <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.value, { color: text }]}>{`${shownValue}${mark}`}</Text>
      {small !== undefined && <Text numberOfLines={2} style={[styles.small, { color: text }]}>{small}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flexGrow: 1, minHeight: 56, borderRadius: 12, borderWidth: 1, paddingHorizontal: SPACE - 3, paddingVertical: 6, justifyContent: 'center' },
  line: { flexGrow: 0, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pressed: { opacity: 0.7 },
  value: { fontSize: 17, lineHeight: 21, fontWeight: '700' },
  small: { fontSize: 12, lineHeight: 16 },
});
