import { StyleSheet, View } from 'react-native';

import { localTime } from '../core/localTime';
import { shadowRatio, sunHours, sunPosition } from '../core/sun';
import type { Place } from '../data/placeSearch';
import { strings } from '../strings/en';
import { directionName } from './describe';
import type { GoldenHours } from './goldenHour';
import { Card, SPACE, Words } from './kit';
import { Sheet } from './Sheet';
import { TEXT } from './textSizes';
import { useColors } from './theme';

const text = strings.light;
const COMPASS_SIZE = 84;
const DOT_SIZE = 16;
const LONGEST_SHADOW = 20;

function showShadow(heightDeg: number): string {
  const ratio = shadowRatio(heightDeg) ?? Infinity;
  return ratio > LONGEST_SHADOW ? text.long : ratio.toFixed(1);
}

// North is up. The dot is the sun, and the line from the middle is the shadow.
function SunCompass({ directionDeg }: { directionDeg: number }) {
  const colors = useColors();
  return (
    <View testID="sun-compass" accessible={false} style={styles.compass}>
      <Words kind="muted" style={styles.north}>{text.north}</Words>
      <View style={[styles.circle, { borderColor: colors.border }]}>
        <View style={[styles.needle, { transform: [{ rotate: `${directionDeg}deg` }] }]}>
          <View style={[styles.sun, { backgroundColor: colors.accent }]} />
          <View style={[styles.shadow, { backgroundColor: colors.muted }]} />
        </View>
      </View>
    </View>
  );
}

interface LightSheetProps {
  place: Place;
  time: string;
  moment: string;
  timezone: string;
  golden: GoldenHours;
  onClose: () => void;
}

// Where the sun is and how long shadows are, to plan photos and maps.
export function LightSheet({ place, time, moment, timezone, golden, onClose }: LightSheetProps) {
  const colors = useColors();
  const sun = sunPosition(place.latitude, place.longitude, time);
  const hours = sunHours(place.latitude, place.longitude, time, timezone);
  const isUp = sun.heightDeg > 0;
  const top = (
    <View style={styles.top}>
      <View style={styles.words}>
        <Words kind="muted">{moment}</Words>
        <Words kind="heading">
          {isUp ? text.sun(directionName(sun.directionDeg), Math.round(sun.directionDeg), Math.round(sun.heightDeg)) : text.sunDown}
        </Words>
        {isUp && <Words>{text.shadows(showShadow(sun.heightDeg), directionName(sun.directionDeg + 180))}</Words>}
      </View>
      {isUp && <SunCompass directionDeg={sun.directionDeg} />}
    </View>
  );
  return (
    <Sheet title={text.title} onClose={onClose} top={top}>
      <Card>
        <Words kind="heading">{strings.now.goldenHour}</Words>
        {golden.next === null && <Words>{strings.now.noGoldenHour}</Words>}
        {golden.morning !== null && <Words>{strings.now.morning(golden.morning)}</Words>}
        {golden.evening !== null && <Words>{strings.now.evening(golden.evening)}</Words>}
        <Words kind="muted">{text.help}</Words>
      </Card>
      <Card testID="sun-hours" style={styles.list}>
        <Words kind="heading">{text.through}</Words>
        {hours.length === 0 && <Words>{text.noSun}</Words>}
        {hours.length > 0 && (
          <View style={styles.row}>
            <Words kind="muted" style={styles.time}>{text.columns.time}</Words>
            <Words kind="muted" style={styles.direction}>{text.columns.direction}</Words>
            <Words kind="muted" style={styles.number}>{text.columns.height}</Words>
            <Words kind="muted" style={styles.shadowText}>{text.columns.shadow}</Words>
          </View>
        )}
        {hours.map((hour) => {
          const { clock } = localTime(hour.time, timezone);
          const direction = directionName(hour.directionDeg);
          const height = Math.round(hour.heightDeg);
          const shadow = `${showShadow(hour.heightDeg)}×`;
          const weight = { fontWeight: hour.time === time ? '700' : '400' } as const;
          return (
            <View
              key={hour.time} accessible accessibilityLabel={text.row(clock, direction, height, shadow)}
              style={[styles.row, { borderTopWidth: 1, borderColor: colors.border }]}
            >
              <Words style={[styles.time, weight]}>{clock}</Words>
              <Words style={[styles.direction, weight]}>{direction}</Words>
              <Words style={[styles.number, weight]}>{`${height}°`}</Words>
              <Words style={[styles.shadowText, weight]}>{shadow}</Words>
            </View>
          );
        })}
        {hours.length > 0 && <Words kind="muted">{text.shadowHelp}</Words>}
      </Card>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: SPACE },
  words: { flex: 1, gap: 4 },
  compass: { alignItems: 'center', gap: 8, paddingBottom: DOT_SIZE / 2 },
  circle: { width: COMPASS_SIZE, height: COMPASS_SIZE, borderRadius: COMPASS_SIZE / 2, borderWidth: 2, alignItems: 'center' },
  north: TEXT.small,
  needle: { position: 'absolute', top: -2, bottom: -2, width: DOT_SIZE, alignItems: 'center' },
  sun: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2, marginTop: -DOT_SIZE / 2 },
  shadow: { position: 'absolute', top: '50%', width: 4, height: '36%', borderRadius: 2 },
  list: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 6 },
  time: { width: 52 },
  direction: { flex: 1 },
  number: { width: 56, textAlign: 'right' },
  shadowText: { width: 76, textAlign: 'right' },
});
