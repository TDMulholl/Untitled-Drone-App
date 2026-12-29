import { StyleSheet, Text, View } from 'react-native';

import type { Assessment } from '../core/assess';
import type { UnitSettings } from '../core/units';
import type { FlyingWindow } from '../core/windows';
import { strings } from '../strings/en';
import { describeNext, describeReason } from './describe';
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
      <Text style={line}>{describeNext(assessment.time, windows, timezone)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 16, padding: SPACE + 6, gap: SPACE / 2 },
  title: { fontSize: 30, fontWeight: '800' },
  line: { fontSize: 17, lineHeight: 23, fontWeight: '500' },
});
