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
import { LevelBadge } from './LevelBadge';
import { LimitRow } from './LimitRow';
import { Sheet } from './Sheet';
import { UnitChoice } from './UnitChoice';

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

function LimitResult({ limitKey, assessment }: { limitKey: LimitKey; assessment: Assessment }) {
  const { units } = useSavedData().saved;
  const { limits } = useSettings();
  const { value, level } = assessment.measures[limitKey];
  return (
    <>
      <LevelBadge level={level} />
      {level !== 'off' && value !== null && <Words>{describeMargin(limitKey, value, limits[limitKey], units)}</Words>}
    </>
  );
}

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
  const { settings, change } = useSettings();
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
  return (
    <Sheet title={title} onClose={onClose}>
      <Card>
        {name !== 'goldenHour' && <Words kind="heading">{[strings.current(shown), ...where].join(', ')}</Words>}
        {shownLimit && <LimitResult limitKey={shownLimit} assessment={assessment} />}
        {name === 'visibility' && fogRisk(hour) === 'likely' && <Words kind="warning">{strings.now.fogLikely}</Words>}
        {name === 'goldenHour' && golden.next === null && <Words>{strings.now.noGoldenHour}</Words>}
        {name === 'goldenHour' && golden.morning !== null && <Words>{strings.now.morning(golden.morning)}</Words>}
        {name === 'goldenHour' && golden.evening !== null && <Words>{strings.now.evening(golden.evening)}</Words>}
        <Words kind="muted">{strings.measureHelp[name]}</Words>
      </Card>
      {limits.map((key) => <LimitRow key={key} limitKey={key} isInPopup />)}
      {hasStyle && (
        <Card>
          <Words kind="heading">{strings.settings.style}</Words>
          <Words kind="muted">{strings.settings.styleHelp}</Words>
          <Choices options={styleOptions} selected={settings.style} onSelect={(style) => change({ style })} />
        </Card>
      )}
      {hasHeight && <HeightInput key={units.height} heightM={settings.heightM} unit={units.height} onChange={(heightM) => change({ heightM })} />}
      {unitNames.length > 0 && <Card>{unitNames.map((unit) => <UnitChoice key={unit} name={unit} />)}</Card>}
    </Sheet>
  );
}
