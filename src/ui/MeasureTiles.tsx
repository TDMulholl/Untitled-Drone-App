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
const TILE_COUNT = 10;
const MAX_TILE_HEIGHT = 130;

const worstOf = (first: MeasureLevel, second: MeasureLevel): MeasureLevel =>
  (['red', 'yellow', 'none', 'green', 'off'] as const).find((level) => first === level || second === level) ?? 'none';

// More columns on wide screens, and fewer with large text.
export function columnCount(width: number, fontScale: number): number {
  const room = width / Math.max(1, fontScale);
  if (room >= 900) return 6;
  if (room >= 600) return 4;
  return room >= 320 ? 3 : 2;
}

interface MeasureTilesProps {
  assessment: Assessment;
  hour: HourWeather;
  isDailyKp: boolean;
  golden: GoldenHours;
  onOpen: (name: SheetName) => void;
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

  const tile = (key: Exclude<LimitKey, 'tempLow' | 'tempHigh'>, note?: string) => {
    const { value, level } = measures[key];
    return (
      <MeasureTile
        key={key} name={strings.measures[key]} width={tileWidth} level={level} note={note}
        value={value === null ? null : formatMeasure(key, value, units)} onPress={() => onOpen(key)}
      />
    );
  };
  const { value: tempC } = measures.tempLow;
  // A tile that would be alone in its row becomes a low line instead.
  const isGoldenAlone = TILE_COUNT % columns === 1;
  const rowCount = isGoldenAlone ? (TILE_COUNT - 1) / columns : Math.ceil(TILE_COUNT / columns);
  const goldenTile = (
    <MeasureTile
      name={strings.now.goldenHour} width={isGoldenAlone ? width - 2 * PAGE_SPACE : tileWidth} isLine={isGoldenAlone}
      value={golden.next ?? strings.now.noGoldenHour} onPress={() => onOpen('goldenHour')}
    />
  );
  return (
    <>
      <View style={[styles.tiles, { maxHeight: rowCount * MAX_TILE_HEIGHT * Math.max(1, fontScale) }]}>
        {tile('wind', wind ? strings.windFrom(directionName(wind.directionDeg)) : undefined)}
        {tile('gust', strings.estimate)}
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
        {!isGoldenAlone && goldenTile}
      </View>
      {isGoldenAlone && goldenTile}
    </>
  );
}

const styles = StyleSheet.create({
  // Fills the rest of the screen, so the rows grow on tall phones, up to a limit.
  tiles: { flexGrow: 1, alignContent: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
});
