import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { MeasureLevel } from '../core/assess';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { hasColor } from './levelColors';
import { useColors, useLevelColors } from './theme';

const TALL_SCREEN = 760;
const PADDING = 3;
const SHORT_PADDING = 1;
const NAME_AND_VALUE = 16 + 21;
const NOTE = 16;

// Short screens get less text and spacing, so the whole page fits.
export const useIsTall = () => useWindowDimensions().height >= TALL_SCREEN;

interface MeasureTileProps {
  name: string;
  value: string | null;
  level?: MeasureLevel; // left out for measures without limits
  levelText?: string; // read out instead of the usual name of the level
  note?: string;
  width: number;
  hasNoteSpace?: boolean;
  isButton?: boolean; // looks like the other buttons, for a setting
  onPress: () => void;
}

// The whole tile has the colour of its result.
export function MeasureTile({ name, value, level, levelText, note, width, hasNoteSpace = true, isButton = false, onPress }: MeasureTileProps) {
  const colors = useColors();
  const levelColors = useLevelColors();
  const { showMarks } = useSavedData().saved.accessibility;
  const { back, text } = hasColor(level) ? levelColors[level] : { back: isButton ? colors.control : colors.card, text: isButton ? colors.accent : colors.text };
  const borderColor = hasColor(level) ? back : isButton ? colors.accent : colors.line;
  // Every card with a result has room for a note, so they are all the same size.
  const lines = NAME_AND_VALUE + (hasNoteSpace ? NOTE : 0);
  const padding = useIsTall() ? PADDING : SHORT_PADDING;
  const minHeight = padding * 2 + 2 + lines * Math.max(1, useWindowDimensions().fontScale);
  const mark = showMarks && level !== undefined ? strings.forecast.marks[level] : '';
  const shownValue = value ?? strings.levels.none;
  const small = level === 'off' ? strings.levels.off : note;
  const label = [name, shownValue, levelText ?? (level && strings.levels[level]), note].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityHint={strings.now.openMeasure} onPress={onPress}
      style={({ pressed }) => [styles.tile, { width, minHeight, paddingVertical: padding, backgroundColor: back, borderColor }, pressed && styles.pressed]}
    >
      <View style={styles.name}>
        {isButton && <MaterialCommunityIcons name="pencil" size={14} color={text} />}
        <Text numberOfLines={1} style={[styles.small, { color: text }]}>{name}</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.value, { color: text }]}>{`${shownValue}${mark}`}</Text>
      {small !== undefined && <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.small, { color: text }]}>{small}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pressed: { opacity: 0.7 },
  value: { fontSize: 17, lineHeight: 21, fontWeight: '700', textAlign: 'center' },
  small: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
});
