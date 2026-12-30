import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { MeasureLevel } from '../core/assess';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { hasColor } from './levelColors';
import { useScreenSize } from './screenSize';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors, useLevelColors } from './theme';

const PADDING = 3;
const SHORT_PADDING = 1;
const NAME_AND_VALUE = TEXT.small.lineHeight + TEXT.heading.lineHeight;
const NOTE = TEXT.small.lineHeight;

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
  const padding = useScreenSize().isShort ? SHORT_PADDING : PADDING;
  const minHeight = padding * 2 + 2 + lines * Math.max(1, useWindowDimensions().fontScale);
  const mark = showMarks && level !== undefined ? strings.forecast.marks[level] : '';
  const shownValue = value ?? strings.levels.none;
  const small = level === 'off' ? strings.levels.off : note;
  const label = [name, shownValue, levelText ?? (level && strings.levels[level]), note].filter(Boolean).join(', ');
  return (
    <Tappable
      accessibilityRole="button" accessibilityLabel={label} accessibilityHint={strings.now.openMeasure} onPress={onPress}
      style={[styles.tile, { width, minHeight, paddingVertical: padding, backgroundColor: back, borderColor }]}
    >
      <View style={styles.name}>
        {isButton && <MaterialCommunityIcons name="pencil" size={14} color={text} />}
        <Text numberOfLines={1} style={[styles.small, { color: text }]}>{name}</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.value, { color: text }]}>{`${shownValue}${mark}`}</Text>
      {small !== undefined && <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.small, { color: text }]}>{small}</Text>}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  value: { ...TEXT.heading, fontWeight: '700', textAlign: 'center' },
  small: { ...TEXT.small, textAlign: 'center' },
});
