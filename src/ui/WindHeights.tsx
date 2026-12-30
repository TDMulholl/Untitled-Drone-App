import { StyleSheet, View } from 'react-native';

import { levelFor } from '../core/limits';
import type { HourWeather } from '../core/types';
import { METRES_PER_FOOT, type UnitSettings } from '../core/units';
import { heightsAround, highestGoodHeight, windAt } from '../core/wind';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { formatHeightText, formatMeasure } from './describe';
import { Card, SPACE, Words } from './kit';
import { LevelBadge } from './LevelBadge';
import { useColors } from './theme';

const LEGAL_HEIGHT_M = 122;
const FEET_STEP = 10;
const text = strings.now;

// Rounded down, so the shown height is never above the good one.
const formatHighest = (heightM: number, units: UnitSettings) =>
  formatHeightText(units.height === 'm' ? heightM : Math.floor(heightM / METRES_PER_FOOT / FEET_STEP) * FEET_STEP * METRES_PER_FOOT, units);

// A line between the good heights and the ones above them.
function HighestLine({ label }: { label: string }) {
  const colors = useColors();
  return (
    <View testID="highest-good" accessible accessibilityLabel={label} style={styles.line}>
      <View style={[styles.dashes, { borderColor: colors.accent }]} />
      <Words kind="muted" style={[styles.bold, { color: colors.accent }]}>{label}</Words>
      <View style={[styles.dashes, { borderColor: colors.accent }]} />
    </View>
  );
}

// The steady wind below and above the flying height, and up to where it is good.
export function WindHeights({ hour }: { hour: HourWeather }) {
  const colors = useColors();
  const { units } = useSavedData().saved;
  const { settings, limits } = useSettings();
  const isOff = settings.limitsOff.includes('wind');
  // Heights above the last one with a forecast say nothing, so they are left out.
  const heights = heightsAround(settings.heightM).filter((heightM) => heightM <= settings.heightM || windAt(hour.winds, heightM) !== null);
  const highest = isOff ? null : highestGoodHeight(hour.winds, (speedMs) => levelFor('wind', speedMs, limits.wind) === 'green');
  const isKnown = windAt(hour.winds, heights[heights.length - 1]) !== null;
  const highestText = highest && formatHighest(highest.heightM, units);
  // The line goes above the first good height. With only good heights in the list, the text at the top is enough.
  const lineAt = highest && !highest.isTop && highest.heightM < heights[0] ? heights.find((heightM) => heightM <= highest.heightM) : undefined;
  return (
    <Card testID="wind-heights">
      <Words kind="heading">{text.windHeights}</Words>
      {!isOff && isKnown && (highestText === null ? <Words style={styles.bold}>{text.noGoodHeight}</Words>
        : <Words kind="heading" style={{ color: colors.good }}>{text.goodUpTo(highestText)}</Words>)}
      <View>
        {heights.map((heightM) => {
          const wind = windAt(hour.winds, heightM);
          const height = formatHeightText(heightM, units);
          const speed = wind ? formatMeasure('wind', wind.speedMs, units) : strings.levels.none;
          const isOwn = heightM === settings.heightM;
          const level = isOff ? 'off' : levelFor('wind', wind?.speedMs ?? null, limits.wind);
          return (
            <View key={heightM}>
              {heightM === lineAt && highestText !== null && <HighestLine label={text.highestGood(highestText)} />}
              <View
                testID={isOwn ? 'own-height' : undefined} accessible
                accessibilityLabel={[height, speed, isOwn && text.yourHeight, strings.levels[level]].filter(Boolean).join(', ')}
                style={[styles.row, isOwn && { backgroundColor: colors.control }]}
              >
                <Words style={[styles.height, isOwn && styles.bold]}>{height}</Words>
                <Words style={styles.speed}>{speed}</Words>
                <View style={styles.own}>{isOwn && <Words kind="muted">{text.yourHeight}</Words>}</View>
                <View><LevelBadge level={level} /></View>
              </View>
            </View>
          );
        })}
      </View>
      {!isOff && <Words kind="muted">{text.gustsNotCounted}</Words>}
      {highest !== null && highest.heightM > LEGAL_HEIGHT_M && <Words kind="muted">{text.legalNote}</Words>}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE - 4, minHeight: 36, marginHorizontal: -SPACE / 2, paddingHorizontal: SPACE / 2, borderRadius: 8 },
  height: { width: '22%' },
  speed: { minWidth: 72, fontWeight: '700' },
  own: { flex: 1 },
  bold: { fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE / 2, marginVertical: 2 },
  dashes: { flex: 1, borderTopWidth: 2, borderStyle: 'dashed' },
});
