import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Assessment } from '../core/assess';
import { fogRisk } from '../core/fog';
import type { LimitKey } from '../core/limits';
import type { HourWeather } from '../core/types';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { levelLabel, measureName, shownLevel } from './condition';
import { formatHeightText, formatMeasure } from './describe';
import type { GoldenHours } from './goldenHour';
import { worstOf } from './levelColors';
import { MeasureTile } from './MeasureTile';
import type { SheetName } from './MeasureSheet';

export const PAGE_SPACE = 10;
const GAP = 6;
const TALL_SCREEN = 760;

// Short screens get less text and spacing, so the whole page fits.
export const useIsTall = () => useWindowDimensions().height >= TALL_SCREEN;

// Nine cards fill three rows of three. With large text there is room for two in a row.
export function columnCount(width: number, fontScale: number): number {
  const room = width / Math.max(1, fontScale);
  return room >= 320 ? 3 : 2;
}

interface MeasureTilesProps {
  assessment: Assessment;
  hour: HourWeather;
  isDailyKp: boolean;
  golden: GoldenHours;
  onOpen: (name: SheetName | 'height' | 'light') => void;
}

export function MeasureTiles({ assessment, hour, isDailyKp, golden, onOpen }: MeasureTilesProps) {
  const { units, settings } = useSavedData().saved;
  const { width, fontScale } = useWindowDimensions();
  const columns = columnCount(width, fontScale);
  // Rounded down, so the last tile of a row never moves to the next one.
  const tileWidth = Math.floor((width - 2 * PAGE_SPACE - (columns - 1) * GAP) / columns);
  const height = formatHeightText(settings.heightM, units);
  const { measures, condition } = assessment;

  const tile = (key: Exclude<LimitKey, 'tempLow' | 'tempHigh'>, note?: string) => {
    const { value } = measures[key];
    return (
      <MeasureTile
        key={key} name={measureName(key, assessment)} width={tileWidth} level={shownLevel(key, assessment)} levelText={levelLabel(key, assessment)} note={note}
        value={value === null ? null : formatMeasure(key, value, units)} onPress={() => onOpen(key)}
      />
    );
  };
  const { value: tempC } = measures.tempLow;
  const halfWidth = Math.floor((width - 2 * PAGE_SPACE - GAP) / 2);
  return (
    <>
      <View style={styles.tiles}>
        {tile('wind', strings.atHeight(height))}
        {tile('gust', strings.estimateAtHeight(height))}
        <MeasureTile
          name={strings.measures.tempLow} width={tileWidth} level={worstOf(measures.tempLow.level, measures.tempHigh.level)}
          value={tempC === null ? null : formatMeasure('tempLow', tempC, units)} note={strings.atHeight(height)} onPress={() => onOpen('temperature')}
        />
        {tile('rainChance')}
        {tile('rainAmount', condition === 'snow' ? strings.melted : undefined)}
        <MeasureTile
          name={strings.cloud} width={tileWidth} value={hour.cloudPct === null ? null : `${Math.round(hour.cloudPct)}%`} onPress={() => onOpen('cloud')}
        />
        {tile('visibility', fogRisk(hour) === 'likely' ? strings.now.fogShort : undefined)}
        {tile('kp', isDailyKp ? strings.dailyValue : undefined)}
        {tile('satellites')}
      </View>
      <View style={styles.bottom}>
        <MeasureTile isButton hasNoteSpace={false} name={strings.now.height} width={halfWidth} value={height} onPress={() => onOpen('height')} />
        <MeasureTile hasNoteSpace={false} name={strings.now.goldenHour} width={halfWidth} value={golden.next ?? strings.now.noGoldenHour} onPress={() => onOpen('light')} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // Takes most of the spare height, so the page always reaches the menu.
  tiles: { flexGrow: 6, alignContent: 'stretch', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: GAP },
  bottom: { flexGrow: 1, flexDirection: 'row', gap: GAP },
});
