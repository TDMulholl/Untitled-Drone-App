import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { Assessment } from '../core/assess';
import { limitKeys } from '../core/limits';
import type { PlaceForecast } from '../data/forecastService';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { describeAge } from './age';
import { findNext } from './describe';
import { IconButton } from './IconButton';
import { SPACE } from './kit';
import { useIsTall } from './MeasureTile';
import { PlaceChanger } from './PlaceChanger';
import { useLevelColors } from './theme';

const NARROW_WIDTH = 330;

interface SummaryCardProps {
  placeName: string;
  forecast: PlaceForecast;
  assessment: Assessment;
  isNow: boolean;
  loading: boolean;
  hasWarning: boolean;
  onRefresh: () => void;
  onOpen: () => void;
  onGoTo: (time: string) => void;
}

export const resultTitle = (assessment: Assessment, isNow: boolean) =>
  (assessment.level === 'red' && !isNow ? strings.results.redLater : strings.results[assessment.level]);

// Only the answer and what comes next. A tap shows everything behind it.
export function SummaryCard({ placeName, forecast, assessment, isNow, loading, hasWarning, onRefresh, onOpen, onGoTo }: SummaryCardProps) {
  const { settings } = useSavedData().saved;
  const { back, text } = useLevelColors()[assessment.level];
  const isAllOff = settings.limitsOff.length === limitKeys.length;
  const { lead, next, start } = isAllOff ? { lead: settings.severeOn ? strings.now.onlySevereOn : strings.now.allLimitsOff, next: null, start: null } : findNext(assessment, forecast, settings);
  // A later time is a button below. Without one, the text belongs to the answer.
  const line = [lead, start === null ? next : null].filter((part) => part !== null).join(' ');
  const { width, fontScale } = useWindowDimensions();
  // With large text or a small screen, the age moves down to leave room for the place.
  const isNarrow = width / Math.max(1, fontScale) < NARROW_WIDTH;
  const age = <Text style={[styles.small, { color: text }]}>{loading ? strings.age.refreshing : describeAge(forecast.ageMinutes)}</Text>;
  return (
    <View testID="main-card" style={[styles.card, !useIsTall() && styles.shortCard, { backgroundColor: back }]}>
      <View style={styles.top}>
        <View style={styles.placeSpace}>
          <PlaceChanger name={placeName} color={text} />
        </View>
        {hasWarning && (
          <View accessible accessibilityLabel={strings.age.warning}><MaterialCommunityIcons name="alert" size={16} color={text} /></View>
        )}
        {!isNarrow && age}
        <IconButton icon="refresh" label={strings.age.refresh} color={text} disabled={loading} onPress={onRefresh} />
      </View>
      <Pressable accessibilityRole="button" accessibilityHint={strings.now.openSummary} onPress={onOpen} style={styles.answer}>
        <View style={styles.words} accessibilityLiveRegion="polite">
          <Text style={[styles.title, { color: text }]}>{resultTitle(assessment, isNow)}</Text>
          {line !== '' && <Text style={[styles.line, { color: text }]}>{line}</Text>}
          {isNarrow && age}
        </View>
        <MaterialCommunityIcons name="chevron-right" size={28} color={text} />
      </Pressable>
      {start !== null && (
        <Pressable
          accessibilityRole="button" accessibilityHint={strings.now.goToNext} hitSlop={8} onPress={() => onGoTo(start)}
          style={({ pressed }) => [styles.next, { borderColor: text }, pressed && styles.pressed]}
        >
          <Text style={[styles.nextText, { color: text }]}>{next}</Text>
          <MaterialCommunityIcons name="arrow-right" size={18} color={text} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexGrow: 1, borderRadius: 14, paddingLeft: SPACE, paddingTop: 2, paddingBottom: SPACE / 2 },
  shortCard: { paddingBottom: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  placeSpace: { flex: 1 },
  small: { fontSize: 13, lineHeight: 17 },
  answer: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', paddingRight: SPACE / 2 },
  words: { flex: 1 },
  title: { fontSize: 24, lineHeight: 29, fontWeight: '800' },
  line: { fontSize: 14, lineHeight: 19, fontWeight: '500' },
  next: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 31, marginTop: 3, marginRight: SPACE,
    borderRadius: 18, borderWidth: 1.5, paddingHorizontal: SPACE, paddingVertical: 2,
  },
  nextText: { flexShrink: 1, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  pressed: { opacity: 0.6 },
});
