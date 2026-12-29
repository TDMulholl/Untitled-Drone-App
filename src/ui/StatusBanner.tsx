import { StyleSheet, Text, View } from 'react-native';

import type { Assessment } from '../core/assess';
import { localTime } from '../core/localTime';
import type { UnitSettings } from '../core/units';
import { formatWindow, type FlyingWindow } from '../core/windows';
import { strings } from '../strings/en';
import { describeReason } from './describe';
import { SPACE } from './kit';
import { levelColors } from './theme';

interface StatusBannerProps {
  assessment: Assessment;
  isNow: boolean;
  windows: FlyingWindow[];
  timezone: string;
  distanceM: number;
  units: UnitSettings;
}

// Says what comes next, from the chosen hour onwards.
function describeNext(assessment: Assessment, windows: FlyingWindow[], timezone: string): string {
  const coming = windows.filter((window) => window.end > assessment.time);
  const next = coming[0];
  if (!next) return strings.now.noWindow;
  if (next.level === 'yellow') return strings.now.nextCareful(formatWindow(next, timezone));
  if (next.start <= assessment.time) {
    const end = localTime(next.end, timezone);
    return strings.now.goodUntil(`${end.weekday} ${end.clock}`);
  }
  return strings.now.nextGood(formatWindow(next, timezone));
}

export function StatusBanner(props: StatusBannerProps) {
  const { assessment, isNow, windows, timezone, distanceM, units } = props;
  const { back, text } = levelColors[assessment.level];
  const line = [styles.line, { color: text }];
  const title = assessment.level === 'red' && !isNow ? strings.results.redLater : strings.results[assessment.level];
  const [firstReason] = assessment.reasons;
  return (
    <View style={[styles.banner, { backgroundColor: back }]} accessibilityLiveRegion="polite">
      <Text accessibilityRole="header" style={[styles.title, { color: text }]}>{title}</Text>
      <Text style={line}>
        {firstReason ? describeReason(firstReason, assessment.returnTrip, distanceM, units) : strings.now.allGood}
      </Text>
      <Text style={line}>{describeNext(assessment, windows, timezone)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 16, padding: SPACE + 6, gap: SPACE / 2 },
  title: { fontSize: 30, fontWeight: '800' },
  line: { fontSize: 17, lineHeight: 23, fontWeight: '500' },
});
