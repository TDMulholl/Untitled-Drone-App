import { StyleSheet, View } from 'react-native';

import type { Assessment, MeasureLevel } from '../core/assess';
import { limitKeys, type LimitKey } from '../core/limits';
import type { FlyingWindow } from '../core/windows';
import { formatWindow } from '../core/windows';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { levelLabel, shownLevel } from './condition';
import { describeMargin, formatMeasure } from './describe';
import { Button, Card, SPACE, Words } from './kit';
import { LevelBadge } from './LevelBadge';
import { describeLimit } from './limitFields';
import type { SheetName } from './MeasureSheet';
import { Sheet } from './Sheet';
import { Tappable } from './Tappable';
import { useColors, useLevelColors } from './theme';

const order: MeasureLevel[] = ['red', 'yellow', 'none', 'green', 'off'];
const MAX_WINDOWS = 4;

const sheetFor = (key: LimitKey): SheetName => (key === 'tempLow' || key === 'tempHigh' ? 'temperature' : key);

interface SummarySheetProps {
  title: string;
  moment: string; // the day and time of the hour
  assessment: Assessment;
  note?: string; // how sure the values are
  warnings: string[];
  windows: FlyingWindow[];
  availableWindows: FlyingWindow[] | null;
  timezone: string;
  onOpen: (name: SheetName) => void;
  onShare: () => void;
  onClose: () => void;
}

// Every limit with its value, worst first.
export function SummarySheet({ title, moment, assessment, note, warnings, windows, availableWindows, timezone, onOpen, onShare, onClose }: SummarySheetProps) {
  const colors = useColors();
  const topColors = useLevelColors()[assessment.level];
  const { units } = useSavedData().saved;
  const { limits } = useSettings();
  const { measures, severe } = assessment;
  const rank = (key: LimitKey) => (key === 'rainAmount' && severe !== null && severe !== 'unknown' ? -1 : order.indexOf(shownLevel(key, assessment)));
  const keys = [...limitKeys].sort((first, second) => rank(first) - rank(second));
  const isComing = ({ end }: FlyingWindow) => end > assessment.time;
  // Windows that are partly inside the pilot's times are already in the first list.
  const isListed = (window: FlyingWindow) => availableWindows?.some(({ start, end }) => window.start <= start && end <= window.end);
  const coming = (availableWindows ?? windows).filter(isComing).slice(0, MAX_WINDOWS);
  const others = availableWindows === null ? [] : windows.filter((window) => isComing(window) && !isListed(window)).slice(0, MAX_WINDOWS);
  const list = (shown: FlyingWindow[]) => shown.map((window) => (
    <View key={window.start} style={styles.top}>
      <Words style={styles.name}>{formatWindow(window, timezone, assessment.time)}</Words>
      <LevelBadge level={window.level} />
    </View>
  ));
  return (
    <Sheet title={title} onClose={onClose} top={<Words style={{ color: topColors.text }}>{moment}</Words>} topColors={topColors}>
      {note !== undefined && <Words kind="muted">{note}</Words>}
      {warnings.map((warning) => <Words key={warning} kind="warning">{warning}</Words>)}
      <Button kind="plain" icon="share-variant" label={strings.report.share} onPress={onShare} />
      <Card>
        {keys.map((key, index) => {
          const { value } = measures[key];
          const level = shownLevel(key, assessment);
          // What is good or off needs one line. A tap still shows its limits.
          const isProblem = level !== 'green' && level !== 'off';
          const shown = value === null ? strings.levels.none : formatMeasure(key, value, units);
          return (
            <Tappable
              key={key} testID={`summary-${key}`} accessibilityRole="button" accessibilityHint={strings.now.openMeasure} onPress={() => onOpen(sheetFor(key))}
              style={[styles.row, !isProblem && styles.shortRow, index > 0 && { borderTopWidth: 1, borderColor: colors.line }]}
            >
              <View style={styles.top}>
                <Words style={styles.name}>{strings.settings.names[key]}</Words>
                <Words kind="heading">{shown}</Words>
                <LevelBadge level={level} label={levelLabel(key, assessment)} />
              </View>
              {key === 'rainAmount' && severe && <Words>{strings.severe[severe]}</Words>}
              {isProblem && (
                <Words kind="muted">
                  {[value !== null && describeMargin(key, value, limits[key], units), describeLimit(key, limits[key], units)].filter(Boolean).join('. ')}
                </Words>
              )}
            </Tappable>
          );
        })}
      </Card>
      <Card testID="times-available">
        <Words kind="heading">{availableWindows === null ? strings.now.windows : strings.now.windowsInTimes}</Words>
        {coming.length === 0 && <Words>{availableWindows === null ? strings.now.noWindow : strings.now.noAvailableWindow}</Words>}
        {list(coming)}
      </Card>
      {others.length > 0 && (
        <Card testID="times-other">
          <Words kind="heading">{strings.now.otherWindows}</Words>
          {list(others)}
        </Card>
      )}
      <Words kind="muted">{strings.navDrone.note}</Words>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: SPACE / 2, gap: 2 },
  shortRow: { paddingVertical: 3 },
  top: { flexDirection: 'row', alignItems: 'center', gap: SPACE - 4 },
  name: { flex: 1 },
});
