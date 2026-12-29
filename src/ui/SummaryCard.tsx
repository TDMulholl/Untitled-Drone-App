import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Assessment } from '../core/assess';
import { limitKeys } from '../core/limits';
import type { PlaceForecast } from '../data/forecastService';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { describeAge } from './age';
import { describeNext } from './describe';
import { IconButton } from './IconButton';
import { SPACE } from './kit';
import { shortPlace } from './places';
import { useLevelColors } from './theme';

interface SummaryCardProps {
  placeName: string;
  forecast: PlaceForecast;
  assessment: Assessment;
  isNow: boolean;
  loading: boolean;
  onRefresh: () => void;
  onOpen: () => void;
}

export const resultTitle = (assessment: Assessment, isNow: boolean) =>
  (assessment.level === 'red' && !isNow ? strings.results.redLater : strings.results[assessment.level]);

// Only the answer and what comes next. A tap shows everything behind it.
export function SummaryCard({ placeName, forecast, assessment, isNow, loading, onRefresh, onOpen }: SummaryCardProps) {
  const { settings } = useSavedData().saved;
  const { back, text } = useLevelColors()[assessment.level];
  const isAllOff = settings.limitsOff.length === limitKeys.length;
  const next = isAllOff ? strings.now.allLimitsOff : describeNext(assessment.time, forecast.windows, forecast.weather.timezone);
  const hasWarning = forecast.freshness === 'old' || forecast.failures.length > 0;
  const small = [styles.small, { color: text }];
  return (
    <View testID="main-card" style={[styles.card, { backgroundColor: back }]}>
      <View style={styles.top}>
        <MaterialCommunityIcons name="map-marker" size={16} color={text} />
        <Text numberOfLines={1} style={[small, styles.place]}>{shortPlace(placeName)}</Text>
        {hasWarning && (
          <View accessible accessibilityLabel={strings.age.warning}><MaterialCommunityIcons name="alert" size={16} color={text} /></View>
        )}
        <Text numberOfLines={1} style={small}>{loading ? strings.age.refreshing : describeAge(forecast.ageMinutes)}</Text>
        <IconButton icon="refresh" label={strings.age.refresh} color={text} disabled={loading} onPress={onRefresh} />
      </View>
      <Pressable accessibilityRole="button" accessibilityHint={strings.now.openSummary} onPress={onOpen} style={styles.answer}>
        <View style={styles.words} accessibilityLiveRegion="polite">
          <Text style={[styles.title, { color: text }]}>{resultTitle(assessment, isNow)}</Text>
          <Text style={[styles.line, { color: text }]}>{next}</Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={28} color={text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, paddingLeft: SPACE, paddingBottom: SPACE - 2 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  place: { flex: 1, fontWeight: '600' },
  small: { fontSize: 13, lineHeight: 17 },
  answer: { flexDirection: 'row', alignItems: 'center', paddingRight: SPACE / 2 },
  words: { flex: 1 },
  title: { fontSize: 24, lineHeight: 29, fontWeight: '800' },
  line: { fontSize: 14, lineHeight: 19, fontWeight: '500' },
});
