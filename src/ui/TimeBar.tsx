import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';

import { strings } from '../strings/en';
import type { Day } from './days';
import { SPACE } from './kit';
import type { LevelColors } from './levelColors';
import { TEXT } from './textSizes';
import { useColors, useLevelColors } from './theme';

const MIN_HOURS_FOR_LABEL = 12;
const DAY_HOURS = 24;
const VISIBLE_HOURS = 7 * DAY_HOURS;
const HOURS_AHEAD = 12; // stay in view on both sides of the mark, as long as there are more
const TAP_MOVE = 6; // a finger that moves less than this is a tap
const BUBBLE_WIDTH = 64;
// A slow finger moves one step for this many points. A fast one drags the mark along with it.
const POINTS_PER_STEP = 5;
const SLOW_SPEED = 0.06; // points per millisecond
const FAST_SPEED = 0.3;

interface TimeBarProps {
  days: Day[];
  position: number; // in hours from the start of the forecast, such as 5.25
  moment: string; // read out by screen readers
  label?: string; // shown in a bubble above the mark
  stepsPerHour?: number;
  onSelect: (position: number) => void;
  isShort?: boolean; // for short screens, where everything is a little lower and a day is one letter
}

const limit = (value: number, lowest: number, highest: number) => Math.min(highest, Math.max(lowest, value));

// The colours of one day in steps of 15 minutes, up to the first one of the next day, so the days join without a step.
function dayColors(days: Day[], dayIndex: number, levelColors: LevelColors): [string, string, ...string[]] {
  const { hours } = days[dayIndex];
  const levels = hours.flatMap(({ quarters }) => quarters);
  const following = days[dayIndex + 1]?.hours[0].quarters[0] ?? levels[levels.length - 1];
  return [...levels, following].map((level) => levelColors[level].back) as [string, string, ...string[]];
}

// Seven days of the forecast in one bar, which scrolls along with the mark. Its colour at any point is the result at that time.
export function TimeBar({ days, position, moment, label, stepsPerHour = 1, onSelect, isShort = false }: TimeBarProps) {
  const colors = useColors();
  const levelColors = useLevelColors();
  const [width, setWidth] = useState(0);
  const hourCount = days.reduce((count, { hours }) => count + hours.length, 0);
  const visibleHours = Math.min(VISIBLE_HOURS, hourCount);
  const lastStart = hourCount - visibleHours;

  // The first hour in view. It moves only when the mark comes near an end.
  const [savedStart, setSavedStart] = useState(0);
  const start = limit(limit(savedStart, position + HOURS_AHEAD - visibleHours, position - HOURS_AHEAD), 0, lastStart);
  if (start !== savedStart) setSavedStart(start);

  const select = (next: number) => {
    const limited = limit(next, 0, hourCount - 1);
    if (limited !== position) onSelect(limited);
  };
  // Where the finger landed and is now, and the exact time it has reached, before rounding to a step.
  const touch = useRef({ startX: 0, startY: 0, x: 0, timestamp: 0, speed: 0, position: 0, isDrag: false });
  const startTouch = ({ nativeEvent: { pageX, pageY, timestamp } }: GestureResponderEvent) => {
    touch.current = { startX: pageX, startY: pageY, x: pageX, timestamp, speed: 0, position, isDrag: false };
  };
  const moveTouch = ({ nativeEvent: { pageX, pageY, timestamp } }: GestureResponderEvent) => {
    const finger = touch.current;
    if (width === 0) return;
    const moved = pageX - finger.x;
    const speed = Math.abs(moved) / Math.max(1, timestamp - finger.timestamp);
    // Evened out, because the time between two reports varies.
    finger.speed = finger.speed === 0 ? speed : finger.speed * 0.6 + speed * 0.4;
    finger.x = pageX;
    finger.timestamp = timestamp;
    const slowHours = 1 / (POINTS_PER_STEP * stepsPerHour);
    const fastHours = visibleHours / width;
    const share = limit((finger.speed - SLOW_SPEED) / (FAST_SPEED - SLOW_SPEED), 0, 1);
    finger.position = limit(finger.position + moved * (slowHours + (fastHours - slowHours) * share), 0, hourCount - 1);
    if (!finger.isDrag && Math.hypot(pageX - finger.startX, pageY - finger.startY) < TAP_MOVE) return;
    finger.isDrag = true;
    // Minutes would only flicker by in a fast drag.
    const steps = share < 0.5 ? stepsPerHour : 1;
    select(Math.round(finger.position * steps) / steps);
  };
  // Only a quick tap jumps to the touched time.
  const endTouch = ({ nativeEvent }: GestureResponderEvent) => {
    if (!touch.current.isDrag && width > 0) select(Math.floor(start + (nativeEvent.locationX / width) * visibleHours));
  };
  const step = ({ nativeEvent }: AccessibilityActionEvent) =>
    select(position + (nativeEvent.actionName === 'increment' ? DAY_HOURS : -DAY_HOURS));

  // The colours stay the same while the mark moves.
  const parts = useMemo(() => days.map(({ dayKey, hours }, dayIndex) => (
    <LinearGradient
      key={dayKey} testID="bar-day" colors={dayColors(days, dayIndex, levelColors)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
      style={[{ flex: hours.length }, dayIndex > 0 && styles.nextDay]}
    />
  )), [days, levelColors]);

  const markX = ((position - start + 0.5 / stepsPerHour) / visibleHours) * width;

  return (
    <View
      testID="time-bar" hitSlop={4} accessible accessibilityRole="adjustable" accessibilityLabel={strings.forecast.bar} accessibilityValue={{ text: moment }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={step}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={startTouch} onResponderMove={moveTouch} onResponderRelease={endTouch}
      style={[styles.touchArea, isShort && styles.shortTouchArea]}
    >
      {/* Touches must land on the area itself, because their position is counted from what was touched. */}
      <View pointerEvents="none">
        {label !== undefined && (
          <View style={[styles.bubbleRow, isShort && styles.shortBubbleRow]}>
            <View testID="bar-bubble" style={[styles.bubble, isShort && styles.shortBubble, { left: limit(markX - BUBBLE_WIDTH / 2, 0, Math.max(0, width - BUBBLE_WIDTH)), backgroundColor: colors.text }]}>
              <Text maxFontSizeMultiplier={1.2} style={[styles.bubbleText, { color: colors.page }]}>{label}</Text>
            </View>
          </View>
        )}
        <View style={styles.window}>
          <View testID="bar-track" style={{ width: `${(hourCount / visibleHours) * 100}%`, left: `${-(start / visibleHours) * 100}%` }}>
            <View style={[styles.bar, isShort && styles.shortBar]}>{parts}</View>
            <View style={[styles.labels, isShort && styles.shortLabels]}>
              {days.map(({ dayKey, title, hours }) => (
                <View key={dayKey} style={{ flex: hours.length }}>
                  {hours.length >= MIN_HOURS_FOR_LABEL && (
                    <Text testID={isShort ? 'day-letter' : undefined} numberOfLines={1} maxFontSizeMultiplier={1.1} style={[styles.label, isShort && styles.shortLabel, { color: colors.muted }]}>
                      {isShort ? title[0] : title.split(' ').slice(0, 2).join(' ')}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          </View>
        </View>
        <View style={[styles.mark, isShort && styles.shortMark, label !== undefined && (isShort ? styles.markUnderShortBubble : styles.markUnderBubble), { left: markX, backgroundColor: colors.text, borderColor: colors.card }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  touchArea: { paddingVertical: SPACE / 3 },
  shortTouchArea: { paddingVertical: 2 },
  bar: { flexDirection: 'row', height: 28 },
  nextDay: { borderLeftWidth: 1, borderColor: '#FFFFFF' },
  window: { borderRadius: 6, overflow: 'hidden' },
  labels: { flexDirection: 'row', paddingTop: 2 },
  label: { textAlign: 'center', ...TEXT.tiny },
  mark: { position: 'absolute', top: -4, width: 8, height: 36, marginLeft: -4, borderRadius: 4, borderWidth: 2 },
  markUnderBubble: { top: 23 },
  // Lower, so the whole page still fits a short screen.
  shortLabels: { paddingTop: 0 },
  shortLabel: { fontWeight: '600' },
  shortBar: { height: 20 },
  shortMark: { height: 28 },
  shortBubbleRow: { height: 23, marginTop: -6 },
  shortBubble: { height: 22 },
  markUnderShortBubble: { top: 13 },
  bubbleRow: { height: 27 },
  bubble: { position: 'absolute', width: BUBBLE_WIDTH, height: 25, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { ...TEXT.body, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
