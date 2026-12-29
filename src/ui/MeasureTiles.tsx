import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Assessment, MeasureLevel } from '../core/assess';
import { fogRisk } from '../core/fog';
import type { LimitKey } from '../core/limits';
import type { HourWeather } from '../core/types';
import { windAt } from '../core/wind';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { directionName, formatHeightText, formatMeasure } from './describe';
import type { GoldenHours } from './goldenHour';
import { MeasureTile } from './MeasureTile';
import type { SheetName } from './MeasureSheet';

export const PAGE_SPACE = 10;
const GAP = 6;
const TALL_SCREEN = 760;

const worstOf = (first: MeasureLevel, second: MeasureLevel): MeasureLevel =>
  (['red', 'yellow', 'none', 'green', 'off'] as const).find((level) => first === level || second === level) ?? 'none';

// Short screens get less text and spacing, so the whole page fits.
export const useIsTall = () => useWindowDimensions().height >= TALL_SCREEN;

// More columns on wide screens, and fewer with large text.
export function columnCount(width: number, fontScale: number): number {
  const room = width / Math.max(1, fontScale);
  if (room >= 600) return 5;
  return room >= 320 ? 3 : 2;
}

interface MeasureTilesProps {
  assessment: Assessment;
  hour: HourWeather;
  isDailyKp: boolean;
  golden: GoldenHours;
  onOpen: (name: SheetName | 'height') => void;
}

export function MeasureTiles({ assessment, hour, isDailyKp, golden, onOpen }: MeasureTilesProps) {
  const { units, settings } = useSavedData().saved;
  const { width, fontScale } = useWindowDimensions();
  const columns = columnCount(width, fontScale);
  // Rounded down, so the last tile of a row never moves to the next one.
  const tileWidth = Math.floor((width - 2 * PAGE_SPACE - (columns - 1) * GAP) / columns);
  const height = formatHeightText(settings.heightM, units);
  const { measures } = assessment;
  const wind = windAt(hour.winds, settings.heightM);

  const isTall = useIsTall();
  const longWind = wind ? strings.windAtHeight(height, directionName(wind.directionDeg)) : strings.atHeight(height);
  const shortWind = wind ? strings.shortWindAtHeight(height, directionName(wind.directionDeg, strings.shortDirections)) : longWind;

  const tile = (key: Exclude<LimitKey, 'tempLow' | 'tempHigh'>, note?: string, spokenNote?: string) => {
    const { value, level } = measures[key];
    return (
      <MeasureTile
        key={key} name={strings.measures[key]} width={tileWidth} level={level} note={note} spokenNote={spokenNote}
        value={value === null ? null : formatMeasure(key, value, units)} onPress={() => onOpen(key)}
      />
    );
  };
  const { value: tempC } = measures.tempLow;
  const halfWidth = Math.floor((width - 2 * PAGE_SPACE - GAP) / 2);
  return (
    <>
      <View style={styles.tiles}>
        {tile('wind', isTall ? longWind : shortWind, longWind)}
        {tile('gust', isTall ? strings.estimateAtHeight(height) : strings.shortEstimateAtHeight(height), strings.estimateAtHeight(height))}
        <MeasureTile
          name={strings.measures.tempLow} width={tileWidth} level={worstOf(measures.tempLow.level, measures.tempHigh.level)}
          value={tempC === null ? null : formatMeasure('tempLow', tempC, units)} note={strings.atHeight(height)} onPress={() => onOpen('temperature')}
        />
        {tile('rainChance')}
        {tile('rainAmount')}
        <MeasureTile
          name={strings.cloud} width={tileWidth} value={hour.cloudPct === null ? null : `${Math.round(hour.cloudPct)}%`} onPress={() => onOpen('cloud')}
        />
        {tile('visibility', fogRisk(hour) === 'likely' ? strings.now.fogShort : undefined)}
        {tile('kp', isDailyKp ? strings.dailyValue : undefined)}
        {tile('satellites')}
      </View>
      <View style={styles.bottom}>
        <MeasureTile name={strings.now.height} width={halfWidth} value={height} onPress={() => onOpen('height')} />
        <MeasureTile name={strings.now.goldenHour} width={halfWidth} value={golden.next ?? strings.now.noGoldenHour} onPress={() => onOpen('goldenHour')} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // Takes most of the spare height, so the page always reaches the menu.
  tiles: { flexGrow: 6, alignContent: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  bottom: { flexGrow: 1, flexDirection: 'row', gap: GAP },
});
