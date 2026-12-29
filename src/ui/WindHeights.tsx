import { StyleSheet, View } from 'react-native';

import { levelFor } from '../core/limits';
import type { HourWeather } from '../core/types';
import { heightsUpTo, windAt } from '../core/wind';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { directionName, formatHeightText, formatMeasure } from './describe';
import { Card, SPACE, Words } from './kit';
import { LevelBadge } from './LevelBadge';

// The steady wind from near the ground up to the flying height, to see if flying lower helps.
export function WindHeights({ hour }: { hour: HourWeather }) {
  const { units } = useSavedData().saved;
  const { settings, limits } = useSettings();
  const isOff = settings.limitsOff.includes('wind');
  return (
    <Card testID="wind-heights">
      <Words kind="heading">{strings.now.windHeights}</Words>
      {heightsUpTo(settings.heightM).map((heightM) => {
        const wind = windAt(hour.winds, heightM);
        const height = formatHeightText(heightM, units);
        const speed = wind ? formatMeasure('wind', wind.speedMs, units) : strings.levels.none;
        const direction = wind ? strings.windFrom(directionName(wind.directionDeg)) : '';
        const level = isOff ? 'off' : levelFor('wind', wind?.speedMs ?? null, limits.wind);
        return (
          <View key={heightM} accessible accessibilityLabel={[height, speed, direction, strings.levels[level]].filter(Boolean).join(', ')} style={styles.row}>
            <Words style={styles.height}>{height}</Words>
            <View style={styles.wind}>
              <Words style={styles.speed}>{speed}</Words>
              {direction !== '' && <Words kind="muted">{direction}</Words>}
            </View>
            <View><LevelBadge level={level} /></View>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE },
  height: { width: '22%' },
  wind: { flex: 1 },
  speed: { fontWeight: '700' },
});
