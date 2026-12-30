import { StyleSheet, Text } from 'react-native';

import type { MeasureLevel } from '../core/assess';
import { strings } from '../strings/en';
import { hasColor } from './levelColors';
import { TEXT } from './textSizes';
import { useColors, useLevelColors } from './theme';

export function LevelBadge({ level, label = strings.levels[level] }: { level: MeasureLevel; label?: string }) {
  const colors = useColors();
  const levelColors = useLevelColors();
  const { back, text } = hasColor(level) ? levelColors[level] : { back: colors.border, text: colors.text };
  return <Text style={[styles.badge, { backgroundColor: back, color: text }]}>{label}</Text>;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start', overflow: 'hidden', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, ...TEXT.small, fontWeight: '600',
  },
});
