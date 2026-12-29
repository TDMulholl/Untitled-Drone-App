import type { Assessment, MeasureLevel } from '../core/assess';
import type { LimitKey } from '../core/limits';
import { strings } from '../strings/en';
import { worstOf } from './levelColors';

// The rain cards name what falls: snow, freezing rain or a thunderstorm.
export function measureName(key: LimitKey, { condition }: Assessment): string {
  if (key === 'rainChance' && condition === 'snow') return strings.snowChance;
  if (key !== 'rainAmount' || condition === null || condition === 'dry' || condition === 'rain') return strings.measures[key];
  return strings.conditions[condition];
}

// The level of one measure, with freezing rain, thunderstorms and unknown weather counted for rain.
export function shownLevel(key: LimitKey, { measures, severe }: Assessment): MeasureLevel {
  const { level } = measures[key];
  if (key !== 'rainAmount' || severe === null) return level;
  return severe === 'unknown' ? worstOf(level, 'none') : 'red';
}

// "Over limit" would be wrong when the kind of weather is the problem.
export function levelLabel(key: LimitKey, assessment: Assessment): string {
  const { severe } = assessment;
  return key === 'rainAmount' && severe !== null && severe !== 'unknown' ? strings.unsafe : strings.levels[shownLevel(key, assessment)];
}
