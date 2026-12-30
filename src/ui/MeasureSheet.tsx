import { router } from 'expo-router';

import type { Assessment } from '../core/assess';
import { fogRisk } from '../core/fog';
import type { LimitKey } from '../core/limits';
import { temperatureAt } from '../core/temperature';
import type { HourWeather } from '../core/types';
import type { UnitSettings } from '../core/units';
import { windAt } from '../core/wind';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { levelLabel, measureName, shownLevel } from './condition';
import { describeMargin, directionName, formatHeightText, formatMeasure } from './describe';
import { HeightInput } from './HeightInput';
import { Button, Card, Words } from './kit';
import { hasColor } from './levelColors';
import { LimitList } from './LimitRow';
import { quarterSource, type QuarterTime } from './moment';
import { SevereSwitch } from './SevereSwitch';
import { Sheet } from './Sheet';
import { StyleCard } from './StyleCard';
import { useColors, useLevelColors } from './theme';
import { UnitChoice } from './UnitChoice';
import { WindHeights } from './WindHeights';

export type SheetName = Exclude<LimitKey, 'tempLow' | 'tempHigh'> | 'temperature' | 'cloud';

interface Contents {
  title: string;
  limits: LimitKey[];
  units: (keyof UnitSettings)[];
  hasHeight?: boolean;
  hasStyle?: boolean;
}

const contents: Record<SheetName, Contents> = {
  wind: { title: strings.measures.wind, limits: ['wind'], units: ['wind'], hasHeight: true, hasStyle: true },
  gust: { title: strings.measures.gust, limits: ['gust'], units: ['wind'], hasHeight: true, hasStyle: true },
  temperature: { title: strings.measures.tempLow, limits: ['tempLow', 'tempHigh'], units: ['temperature'], hasHeight: true },
  rainChance: { title: strings.measures.rainChance, limits: ['rainChance'], units: [] },
  rainAmount: { title: strings.measures.rainAmount, limits: ['rainAmount'], units: ['rain'] },
  cloud: { title: strings.cloud, limits: [], units: [] },
  visibility: { title: strings.measures.visibility, limits: ['visibility'], units: ['distance'] },
  kp: { title: strings.measures.kp, limits: ['kp'], units: [] },
  satellites: { title: strings.measures.satellites, limits: ['satellites'], units: [] },
};

interface MeasureSheetProps {
  name: SheetName;
  assessment: Assessment;
  hour: HourWeather;
  quarter?: QuarterTime | null; // null for a full hour
  onClose: () => void;
}

// One measure, with its limits and every setting that changes it.
export function MeasureSheet({ name, assessment, hour, quarter = null, onClose }: MeasureSheetProps) {
  const { units } = useSavedData().saved;
  const colors = useColors();
  const levelColors = useLevelColors();
  const { settings, limits: limitValues, change } = useSettings();
  const openRadar = () => {
    onClose();
    router.push('/radar');
  };
  const { title, limits, units: unitNames, hasHeight, hasStyle } = contents[name];
  const wind = windAt(hour.winds, settings.heightM);
  const [mainLimit] = limits;
  const value = name === 'cloud' ? hour.cloudPct : mainLimit ? assessment.measures[mainLimit].value : null;
  const shown = value === null ? strings.levels.none : mainLimit ? formatMeasure(mainLimit, value, units) : `${Math.round(value)}%`;
  const height = formatHeightText(settings.heightM, units);
  const isAtGround = name === 'temperature' && assessment.isTempAtGround;
  const aboveC = name === 'temperature' ? temperatureAt(hour, settings.heightM) : null;
  const where = [
    hasHeight && value !== null && (isAtGround ? strings.atGround : strings.atHeight(height)),
    name === 'wind' && wind && strings.windFrom(directionName(wind.directionDeg)),
  ].filter(Boolean);
  // Low and high temperature share one value, so only one result shows: a passed limit, or else one that is on.
  const levelOf = (key: LimitKey) => shownLevel(key, assessment);
  const shownLimit = limits.find((key) => ['red', 'yellow'].includes(levelOf(key))) ?? limits.find((key) => levelOf(key) !== 'off') ?? mainLimit;
  const level = shownLimit && levelOf(shownLimit);
  const severe = name === 'rainAmount' ? assessment.severe : null;
  const topColors = hasColor(level) ? levelColors[level] : { back: colors.card, text: colors.text };
  const source = quarter && quarterSource(name, quarter.isEstimate, settings.heightM);
  const current = quarter && source !== 'wholeHour' ? strings.quarter.at(quarter.clock, shown) : strings.current(shown);
  const inTop = { color: topColors.text };
  const top = (
    <>
      <Words kind="heading" style={inTop}>{[current, ...where].join(', ')}</Words>
      {level && <Words kind="heading" style={inTop}>{levelLabel(shownLimit, assessment)}</Words>}
      {severe && <Words style={inTop}>{strings.severe[severe]}</Words>}
      {shownLimit && assessment.measures[shownLimit].level !== 'off' && value !== null && (
        <Words style={inTop}>{describeMargin(shownLimit, value, limitValues[shownLimit], units)}</Words>
      )}
      {aboveC !== null && hour.tempC !== null && (
        <Words style={inTop}>{strings.groundAndHeight(formatMeasure('tempLow', hour.tempC, units), height, formatMeasure('tempLow', aboveC, units))}</Words>
      )}
      {name === 'visibility' && fogRisk(hour) === 'likely' && <Words kind="warning" style={inTop}>{strings.now.fogLikely}</Words>}
      {quarter && source && <Words kind="muted" style={inTop}>{strings.quarter[source](quarter.from, quarter.to)}</Words>}
      <Words kind="muted" style={inTop}>{strings.measureHelp[name]}</Words>
    </>
  );
  return (
    <Sheet title={mainLimit && mainLimit !== 'tempLow' ? measureName(mainLimit, assessment) : title} onClose={onClose} top={top} topColors={topColors}>
      {(name === 'rainChance' || name === 'rainAmount') && <Button label={strings.radar.open} onPress={openRadar} />}
      {limits.length > 0 && (
        <LimitList limitKeys={limits}>{name === 'rainAmount' ? <SevereSwitch /> : undefined}</LimitList>
      )}
      {name === 'wind' && <WindHeights hour={hour} />}
      {hasHeight && <HeightInput key={units.height} heightM={settings.heightM} unit={units.height} onChange={(heightM) => change({ heightM })} />}
      {hasStyle && <StyleCard />}
      {unitNames.length > 0 && <Card>{unitNames.map((unit) => <UnitChoice key={unit} name={unit} />)}</Card>}
    </Sheet>
  );
}
