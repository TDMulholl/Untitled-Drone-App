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

// All heights of the card, in points. The gap above the letters of the result equals the gap below them.
const NORMAL = { paddingTop: 2, topRow: 40, underPlace: 3, gap: 12, betweenMessageAndButton: 2, button: 32, paddingBottom: 6 };
// Lower, so the whole page still fits a short screen.
const SHORT = { paddingTop: 0, topRow: 36, underPlace: 1, gap: 7, betweenMessageAndButton: 1, button: 27, paddingBottom: 3 };

// Only the answer and what comes next. A tap shows everything behind it.
// The card has room for a message and a button, so its height stays the same for every result.
export function SummaryCard({ placeName, forecast, assessment, loading, hasWarning, onRefresh, onOpen, onGoTo }: SummaryCardProps) {
  const { settings } = useSavedData().saved;
  const { back, text } = useLevelColors()[assessment.level];
  const isAllOff = settings.limitsOff.length === limitKeys.length;
  const { lead, next, start } = isAllOff ? { lead: settings.severeOn ? strings.now.onlySevereOn : strings.now.allLimitsOff, next: null, start: null } : findNext(assessment, forecast, settings);
  // A later time is a button below. Without one, the text belongs to the answer.
  const message = [lead?.replace(/\.?\n/, '. '), start === null ? next : null].filter(Boolean).join(' ');

  const { isShort, isNarrow, isSlim } = useScreenSize();
  const { fontScale } = useWindowDimensions();
  const sizes = isShort ? SHORT : NORMAL;
  const result = isSlim ? TEXT.slimResult : TEXT.result;
  const messageText = start !== null ? TEXT.small : message.length > LONG_MESSAGE ? TEXT.note : TEXT.heading;
  const aboveResult = sizes.gap - sizes.underPlace - spaceAbove(result) * fontScale;
  const belowResult = sizes.gap - spaceBelow(result) * fontScale;
  const aboveMessage = belowResult - spaceAbove(messageText) * fontScale;
  // With large text or a small screen, the age moves down to leave room for the place.
  const ageHeight = isNarrow ? TEXT.small.lineHeight * fontScale : 0;
  const minHeight = sizes.paddingTop + sizes.topRow + aboveResult + (result.lineHeight + TEXT.small.lineHeight - spaceAbove(TEXT.small)) * fontScale + belowResult
    + ageHeight + sizes.betweenMessageAndButton + sizes.button + sizes.paddingBottom;

  const age = <Text style={[styles.small, { color: text }]}>{loading ? strings.age.refreshing : describeAge(forecast.ageMinutes)}</Text>;
  const symbolSize = letterHeight(result.fontSize) * fontScale;
  return (
    <View testID="main-card" style={[styles.card, { backgroundColor: back, minHeight, paddingTop: sizes.paddingTop, paddingBottom: sizes.paddingBottom }]}>
      <View testID="main-card-top" style={[styles.top, { minHeight: sizes.topRow }]}>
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
        style={[{ paddingTop: Math.max(0, aboveResult) }, start === null && styles.fill]}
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
          {message !== '' && (
            <Text
              testID="main-card-message" numberOfLines={start !== null && fontScale <= LARGE_TEXT ? 1 : undefined} adjustsFontSizeToFit={start !== null} minimumFontScale={0.8}
              style={[styles.message, messageText, { color: text, marginTop: aboveMessage }]}
            >
              {message}
            </Text>
          )}
          {isNarrow && age}
        </View>
      </Tappable>
      {start !== null && (
        <Tappable
          testID="main-card-button" accessibilityRole="button" accessibilityHint={strings.now.goToNext} hitSlop={8} onPress={() => onGoTo(start)}
          style={[styles.next, { borderColor: text, minHeight: sizes.button, marginTop: message === '' ? belowResult : sizes.betweenMessageAndButton }]}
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
  next: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, marginRight: SPACE,
    borderRadius: 18, borderWidth: 1.5, paddingHorizontal: SPACE, paddingVertical: 2,
  },
  nextText: { flexShrink: 1, ...TEXT.note, fontWeight: '700' },
});
