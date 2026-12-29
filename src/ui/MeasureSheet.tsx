import type { Assessment } from '../core/assess';
import { fogRisk } from '../core/fog';
import type { LimitKey, Style } from '../core/limits';
import type { HourWeather } from '../core/types';
import type { UnitSettings } from '../core/units';
import { windAt } from '../core/wind';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { describeMargin, directionName, formatHeightText, formatMeasure } from './describe';
import type { GoldenHours } from './goldenHour';
import { HeightInput } from './HeightInput';
import { Card, Choices, Words } from './kit';
import { hasColor } from './levelColors';
import { LimitRow } from './LimitRow';
import { Sheet } from './Sheet';
import { useColors, useLevelColors } from './theme';
import { UnitChoice } from './UnitChoice';
import { WindHeights } from './WindHeights';

export type SheetName = Exclude<LimitKey, 'tempLow' | 'tempHigh'> | 'temperature' | 'cloud' | 'goldenHour';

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
  goldenHour: { title: strings.now.goldenHour, limits: [], units: [] },
};

const styleOptions = (Object.keys(strings.styles) as Style[]).map((value) => ({ value, label: strings.styles[value] }));

interface MeasureSheetProps {
  name: SheetName;
  assessment: Assessment;
  hour: HourWeather;
  golden: GoldenHours;
  onClose: () => void;
}

// One measure, with its limits and every setting that changes it.
export function MeasureSheet({ name, assessment, hour, golden, onClose }: MeasureSheetProps) {
  const { units } = useSavedData().saved;
  const colors = useColors();
  const levelColors = useLevelColors();
  const { settings, limits: limitValues, change } = useSettings();
  const { title, limits, units: unitNames, hasHeight, hasStyle } = contents[name];
  const wind = windAt(hour.winds, settings.heightM);
  const [mainLimit] = limits;
  const value = name === 'cloud' ? hour.cloudPct : mainLimit ? assessment.measures[mainLimit].value : null;
  const shown = value === null ? strings.levels.none : mainLimit ? formatMeasure(mainLimit, value, units) : `${Math.round(value)}%`;
  const where = [
    hasHeight && value !== null && strings.atHeight(formatHeightText(settings.heightM, units)),
    name === 'wind' && wind && strings.windFrom(directionName(wind.directionDeg)),
  ].filter(Boolean);
  // Low and high temperature share one value, so only one result shows: a passed limit, or else one that is on.
  const levelOf = (key: LimitKey) => assessment.measures[key].level;
  const shownLimit = limits.find((key) => ['red', 'yellow'].includes(levelOf(key))) ?? limits.find((key) => levelOf(key) !== 'off') ?? mainLimit;
  const level = shownLimit && levelOf(shownLimit);
  const topColors = hasColor(level) ? levelColors[level] : { back: colors.card, text: colors.text };
  const inTop = { color: topColors.text };
  const top = (
    <>
      {name !== 'goldenHour' && <Words kind="heading" style={inTop}>{[strings.current(shown), ...where].join(', ')}</Words>}
      {level && <Words kind="heading" style={inTop}>{strings.levels[level]}</Words>}
      {shownLimit && level !== 'off' && value !== null && (
        <Words style={inTop}>{describeMargin(shownLimit, value, limitValues[shownLimit], units)}</Words>
      )}
      {name === 'visibility' && fogRisk(hour) === 'likely' && <Words kind="warning" style={inTop}>{strings.now.fogLikely}</Words>}
      {name === 'goldenHour' && golden.next === null && <Words style={inTop}>{strings.now.noGoldenHour}</Words>}
      {name === 'goldenHour' && golden.morning !== null && <Words style={inTop}>{strings.now.morning(golden.morning)}</Words>}
      {name === 'goldenHour' && golden.evening !== null && <Words style={inTop}>{strings.now.evening(golden.evening)}</Words>}
      <Words kind="muted" style={inTop}>{strings.measureHelp[name]}</Words>
    </>
  );
  return (
    <Sheet title={title} onClose={onClose} top={top} topColors={topColors}>
      {limits.map((key) => <LimitRow key={key} limitKey={key} isInPopup />)}
      {name === 'wind' && <WindHeights hour={hour} />}
      {hasHeight && <HeightInput key={units.height} heightM={settings.heightM} unit={units.height} onChange={(heightM) => change({ heightM })} />}
      {hasStyle && (
        <Card>
          <Words kind="heading">{strings.settings.style}</Words>
          <Words kind="muted">{strings.settings.styleHelp}</Words>
          <Choices options={styleOptions} selected={settings.style} onSelect={(style) => change({ style })} />
        </Card>
      )}
      {unitNames.length > 0 && <Card>{unitNames.map((unit) => <UnitChoice key={unit} name={unit} />)}</Card>}
    </Sheet>
  );
}
