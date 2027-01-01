import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { Assessment } from '../core/assess';
import { limitKeys } from '../core/limits';
import type { ResultLevel } from '../core/resultColors';
import type { PlaceForecast } from '../data/forecastService';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { describeAge } from './age';
import { cardSpacing } from './cardSpacing';
import { findNext } from './describe';
import { IconButton } from './IconButton';
import { SPACE } from './kit';
import { letterHeight, letterShift, spaceAbove, spaceBelow } from './letterSpace';
import { PlaceChanger } from './PlaceChanger';
import { useScreenSize } from './screenSize';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useLevelColors } from './theme';

interface SummaryCardProps {
  placeName: string;
  forecast: PlaceForecast;
  assessment: Assessment;
  loading: boolean;
  hasWarning: boolean;
  onRefresh: () => void;
  onOpen: () => void;
  onGoTo: (time: string) => void;
}

const SYMBOLS: Record<ResultLevel, ComponentProps<typeof MaterialCommunityIcons>['name']> = {
  green: 'check-bold', yellow: 'exclamation-thick', red: 'close-thick',
};
const LONG_MESSAGE = 40; // letters that fit on one line in the larger size
const LARGE_TEXT = 1.1; // from this text size of the phone on, a message may take more lines

// Only the answer and what comes next. A tap shows everything behind it.
// The place and the button stay at the same distance from the edges, with the result in the middle between them.
export function SummaryCard({ placeName, forecast, assessment, loading, hasWarning, onRefresh, onOpen, onGoTo }: SummaryCardProps) {
  const { settings } = useSavedData().saved;
  const { back, text } = useLevelColors()[assessment.level];
  const isAllOff = settings.limitsOff.length === limitKeys.length;
  const { lead, next, start } = isAllOff ? { lead: settings.severeOn ? strings.now.onlySevereOn : strings.now.allLimitsOff, next: null, start: null } : findNext(assessment, forecast, settings);
  // A later time is a button below. Without one, the text belongs to the answer.
  const message = [lead?.replace(/\.?\n/, '. '), start === null ? next : null].filter(Boolean).join(' ');

  const { isShort, isNarrow, isSlim } = useScreenSize();
  const { fontScale } = useWindowDimensions();
  const result = isSlim ? TEXT.slimResult : TEXT.result;
  const isLong = message.length > LONG_MESSAGE;
  // Two lines of the larger text don't fit in the place of the button on a short card.
  const messageText = !isLong ? TEXT.heading : isShort ? TEXT.small : TEXT.note;
  const hasExtraLine = start !== null && message !== '';
  // With large text or a small screen, the age moves down to leave room for the place.
  const spacing = cardSpacing({ isShort, fontScale, result, hasExtraLine, hasAgeLine: isNarrow });
  const aboveResult = spacing.aboveLetters - (spacing.topRow - spacing.place) / 2 - spaceAbove(result) * fontScale;
  // A message without a button is level with where the button would be. In large text it grows upwards from the bottom.
  const underMessage = fontScale > LARGE_TEXT ? 0 : (spacing.button - messageText.lineHeight * fontScale * (isLong ? 2 : 1)) / 2;

  const age = <Text style={[styles.small, { color: text }]}>{loading ? strings.age.refreshing : describeAge(forecast.ageMinutes)}</Text>;
  const symbolSize = letterHeight(result.fontSize) * fontScale;
  return (
    <View testID="main-card" style={[styles.card, { backgroundColor: back, minHeight: spacing.height, paddingTop: spacing.paddingTop, paddingBottom: spacing.paddingBottom }]}>
      <View testID="main-card-top" style={[styles.top, { minHeight: spacing.topRow }]}>
        <View style={styles.placeSpace}>
          <PlaceChanger name={placeName} color={text} />
        </View>
        {hasWarning && (
          <View accessible accessibilityLabel={strings.age.warning}><MaterialCommunityIcons name="alert" size={16} color={text} /></View>
        )}
        {!isNarrow && age}
        <View style={isShort && styles.lowRefresh}>
          <IconButton icon="refresh" label={strings.age.refresh} color={text} disabled={loading} onPress={onRefresh} />
        </View>
      </View>
      <Tappable
        accessibilityRole="button" accessibilityHint={strings.now.openSummary} onPress={onOpen}
        style={[{ paddingTop: Math.max(0, aboveResult), marginTop: Math.min(0, aboveResult) }, start === null && styles.fill]}
      >
        <View accessibilityLiveRegion="polite">
          <View style={styles.resultRow}>
            <View
              testID="result-symbol"
              style={[styles.symbol, { width: symbolSize, height: symbolSize, borderRadius: symbolSize / 2, backgroundColor: text, transform: [{ translateY: letterShift(result.fontSize) * fontScale }] }]}
            >
              <MaterialCommunityIcons name={SYMBOLS[assessment.level]} size={Math.round(symbolSize * 0.7)} color={back} allowFontScaling={false} />
            </View>
            <Text style={[styles.result, result, { color: text }]}>{strings.results[assessment.level]}</Text>
            <MaterialCommunityIcons name="chevron-right" size={28} color={text} />
          </View>
          {hasExtraLine && (
            <Text
              testID="main-card-message" numberOfLines={fontScale <= LARGE_TEXT ? 1 : undefined} adjustsFontSizeToFit minimumFontScale={0.8}
              style={[styles.message, TEXT.small, {
                color: text, marginTop: spacing.aroundExtraLine - spaceBelow(result) * fontScale - spaceAbove(TEXT.small) * fontScale,
                marginBottom: spacing.aroundExtraLine - spaceBelow(TEXT.small) * fontScale,
              }]}
            >
              {message}
            </Text>
          )}
          {start === null && (
            <View style={[styles.messagePlace, { minHeight: spacing.messageRoom }]}>
              {message !== '' && <Text testID="main-card-message" style={[styles.message, messageText, { color: text, marginBottom: underMessage }]}>{message}</Text>}
            </View>
          )}
          {isNarrow && age}
        </View>
      </Tappable>
      {start !== null && (
        <Tappable
          testID="main-card-button" accessibilityRole="button" accessibilityHint={strings.now.goToNext} hitSlop={8} onPress={() => onGoTo(start)}
          style={[styles.next, { borderColor: text, minHeight: spacing.button, marginTop: hasExtraLine ? 0 : spacing.underResult }]}
        >
          <Text style={[styles.nextText, { color: text }]}>{next}</Text>
          <MaterialCommunityIcons name="arrow-right" size={18} color={text} />
        </Tappable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, paddingLeft: SPACE },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lowRefresh: { marginVertical: -2 },
  placeSpace: { flex: 1 },
  small: TEXT.small,
  fill: { flexGrow: 1 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingRight: SPACE / 2 },
  symbol: { alignItems: 'center', justifyContent: 'center' },
  result: { flex: 1, fontWeight: '900', letterSpacing: -0.5 },
  message: { paddingRight: SPACE, fontWeight: '600' },
  messagePlace: { justifyContent: 'flex-end' },
  next: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, marginRight: SPACE,
    borderRadius: 18, borderWidth: 1.5, paddingHorizontal: SPACE, paddingVertical: 2,
  },
  nextText: { flexShrink: 1, ...TEXT.note, fontWeight: '700' },
});
