import { StyleSheet, View } from 'react-native';

import type { Level } from '../core/types';
import { strings } from '../strings/en';
import { Card, LevelBadge, Words } from './kit';

interface MeasureTileProps {
  name: string;
  value: string | null;
  level?: Level; // left out for measures that are only shown
  note?: string;
}

export function MeasureTile({ name, value, level, note }: MeasureTileProps) {
  return (
    <Card style={styles.tile}>
      <View accessible style={styles.inside}>
        <Words kind="muted">{name}</Words>
        <Words kind="heading">{value ?? strings.levels.none}</Words>
        {level !== undefined && value !== null && <LevelBadge level={level} />}
        {note !== undefined && <Words kind="muted">{note}</Words>}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  // Two tiles fit side by side, and one grows to the full width with large text.
  tile: { flexGrow: 1, flexBasis: 150 },
  inside: { gap: 4 },
});
