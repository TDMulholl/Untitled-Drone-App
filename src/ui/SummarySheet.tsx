import { Pressable, StyleSheet, View } from 'react-native';

import type { Assessment, MeasureLevel } from '../core/assess';
import { limitKeys, type LimitKey } from '../core/limits';
import type { FlyingWindow } from '../core/windows';
import { formatWindow } from '../core/windows';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { describeMargin, formatMeasure } from './describe';
import { SPACE, Words, Card } from './kit';
import { LevelBadge } from './LevelBadge';
import { describeLimit } from './limitFields';
import type { SheetName } from './MeasureSheet';
import { Sheet } from './Sheet';
import { useColors } from './theme';

const order: MeasureLevel[] = ['red', 'yellow', 'none', 'green', 'off'];
const MAX_WINDOWS = 4;

const sheetFor = (key: LimitKey): SheetName => (key === 'tempLow' || key === 'tempHigh' ? 'temperature' : key);

interface SummarySheetProps {
  title: string;
  moment: string; // the day and time of the hour
  assessment: Assessment;
  warnings: string[];
  windows: FlyingWindow[];
  timezone: string;
  onOpen: (name: SheetName) => void;
  onClose: () => void;
}

// Every limit with its value, worst first.
export function SummarySheet({ title, moment, assessment, warnings, windows, timezone, onOpen, onClose }: SummarySheetProps) {
  const colors = useColors();
  const { units } = useSavedData().saved;
  const { limits } = useSettings();
  const { measures } = assessment;
  const keys = [...limitKeys].sort((first, second) => order.indexOf(measures[first].level) - order.indexOf(measures[second].level));
  const coming = windows.filter(({ end }) => end > assessment.time).slice(0, MAX_WINDOWS);
  return (
    <Sheet title={title} onClose={onClose}>
      <Words kind="muted">{moment}</Words>
      {warnings.map((warning) => <Words key={warning} kind="warning">{warning}</Words>)}
      <Card>
        {keys.map((key, index) => {
          const { value, level } = measures[key];
          const shown = value === null ? strings.levels.none : formatMeasure(key, value, units);
          return (
            <Pressable
              key={key} testID={`summary-${key}`} accessibilityRole="button" accessibilityHint={strings.now.openMeasure} onPress={() => onOpen(sheetFor(key))}
              style={[styles.row, index > 0 && { borderTopWidth: 1, borderColor: colors.line }]}
            >
              <View style={styles.top}>
                <Words style={styles.name}>{strings.settings.names[key]}</Words>
                <Words kind="heading">{shown}</Words>
                <LevelBadge level={level} />
              </View>
              {level !== 'off' && (
                <Words kind="muted">
                  {[value !== null && describeMargin(key, value, limits[key], units), describeLimit(key, limits[key], units)].filter(Boolean).join('. ')}
                </Words>
              )}
            </Pressable>
          );
        })}
      </Card>
      <Card>
        <Words kind="heading">{strings.now.windows}</Words>
        {coming.length === 0 && <Words>{strings.now.noWindow}</Words>}
        {coming.map((window) => (
          <View key={window.start} style={styles.top}>
            <Words style={styles.name}>{formatWindow(window, timezone)}</Words>
            <LevelBadge level={window.level} />
          </View>
        ))}
      </Card>
      <Words kind="muted">{strings.navDrone.note}</Words>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: SPACE / 2, gap: 2 },
  top: { flexDirection: 'row', alignItems: 'center', gap: SPACE - 4 },
  name: { flex: 1 },
});
