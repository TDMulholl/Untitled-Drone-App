import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Assessment } from '../core/assess';
import { limitKeys } from '../core/limits';
import type { PlaceForecast } from '../data/forecastService';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { describeAge } from './age';
import { describeNext, describeReason } from './describe';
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

// The answer in as few words as possible. A tap shows everything behind it.
export function SummaryCard({ placeName, forecast, assessment, isNow, loading, onRefresh, onOpen }: SummaryCardProps) {
  const { units, settings } = useSavedData().saved;
  const { back, text } = useLevelColors()[assessment.level];
  const [reason, ...others] = assessment.reasons;
  const offCount = settings.limitsOff.length;
  const isAllOff = offCount === limitKeys.length;
  const why = reason
    ? [describeReason(reason, units), others.length > 0 && strings.now.more(others.length)].filter(Boolean).join(', ')
    : isAllOff ? strings.now.allLimitsOff : strings.now.allGood;
  const failed = forecast.failures.map((source) => strings.age.sources[source]).join(', ');
  const small = [styles.small, { color: text }];
  return (
    <View style={[styles.card, { backgroundColor: back }]}>
      <View style={styles.top}>
        <MaterialCommunityIcons name="map-marker" size={16} color={text} />
        <Text numberOfLines={1} style={[small, styles.place]}>{shortPlace(placeName)}</Text>
        <Text numberOfLines={1} style={small}>{loading ? strings.age.refreshing : describeAge(forecast.ageMinutes)}</Text>
        <IconButton icon="refresh" label={strings.age.refresh} color={text} disabled={loading} onPress={onRefresh} />
      </View>
      <Pressable accessibilityRole="button" accessibilityHint={strings.now.openSummary} onPress={onOpen} style={styles.answer}>
        <View style={styles.words} accessibilityLiveRegion="polite">
          <Text style={[styles.title, { color: text }]}>{resultTitle(assessment, isNow)}</Text>
          <Text style={[styles.line, { color: text }]}>{why}</Text>
          <Text style={[styles.line, { color: text }]}>{describeNext(assessment.time, forecast.windows, forecast.weather.timezone)}</Text>
          {offCount > 0 && !isAllOff && <Text style={small}>{strings.now.limitsOff(offCount)}</Text>}
          {forecast.freshness === 'old' && <Text style={small}>{strings.age.old}</Text>}
          {failed !== '' && <Text style={small}>{strings.age.failed(failed)}</Text>}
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
