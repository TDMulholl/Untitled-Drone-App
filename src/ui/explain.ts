import type { Settings } from '../core/assess';
import { droneLimits, limitKeys, resolveLimits, type LimitKey } from '../core/limits';
import { formatWind, type UnitSettings } from '../core/units';
import { strings } from '../strings/en';
import { formatMeasure } from './describe';

const text = strings.settings;
const percent = (part: number, whole: number) => Math.round((100 * part) / whole);

// The limits with every hand edit left out, with and without the purpose.
function compareLimits({ drone, style, purpose }: Settings) {
  return { before: resolveLimits(drone, style, 'general', {}), after: resolveLimits(drone, style, purpose, {}) };
}

interface PurposeChange {
  key: LimitKey;
  part: 'yellow' | 'red'; // the number that tells the change best
  before: number;
  after: number;
}

export function listPurposeChanges(settings: Settings): PurposeChange[] {
  const { before, after } = compareLimits(settings);
  return limitKeys.flatMap((key) => {
    const part = (['red', 'yellow'] as const).find((name) => before[key][name] !== after[key][name]);
    return part ? [{ key, part, before: before[key][part]!, after: after[key][part]! }] : [];
  });
}

const isWindKey = (key: LimitKey): key is 'wind' | 'gust' => key === 'wind' || key === 'gust';

// What changed one limit, or null when it is the general one.
export function describeOrigin(key: LimitKey, settings: Settings, units: UnitSettings): string | null {
  const { drone, style, purpose, edits } = settings;
  if (edits[key]) return text.fromEdit;
  const fromDrone = drone ? droneLimits(drone, style)[key] : undefined;
  const base = !drone || !fromDrone ? null
    : isWindKey(key) ? text.fromShare(percent(fromDrone.red!, drone.maxWindMs), formatWind(drone.maxWindMs, units.wind)) : text.fromRange;
  const change = listPurposeChanges(settings).find((candidate) => candidate.key === key);
  if (!change) return base;
  const purposeName = strings.purposes[purpose];
  const partName = change.part === 'red' ? text.limitTitle : text.cautionTitle;
  const moved = isWindKey(key) ? text.fromLess(100 - percent(change.after, change.before), purposeName)
    : text.fromMoved(partName, formatMeasure(key, change.before, units), formatMeasure(key, change.after, units), purposeName);
  return base === null ? moved : text.fromBoth(base, moved);
}

export function describeStyle(settings: Settings, units: UnitSettings): string[] {
  const { drone, style, purpose, edits } = settings;
  if (!drone) return [text.styleNoDrone];
  const { wind, gust } = droneLimits(drone, style);
  const show = (speedMs: number) => formatWind(speedMs, units.wind);
  const share = (speedMs: number) => percent(speedMs, drone.maxWindMs);
  const names = (keys: LimitKey[]) => keys.map((key) => text.names[key]).join(', ');
  const edited = (['wind', 'gust'] as const).filter((key) => edits[key]);
  const stricter = listPurposeChanges(settings).map(({ key }) => key).filter((key) => isWindKey(key) && !edits[key]);
  return [
    text.styleDetails[style],
    text.styleEffect(show(wind!.red!), show(gust!.red!), share(wind!.red!), share(gust!.red!), show(drone.maxWindMs), show(wind!.yellow), show(gust!.yellow)),
    ...(stricter.length > 0 ? [text.stylePurpose(strings.purposes[purpose], names(stricter))] : []),
    ...(edited.length > 0 ? [text.styleEdited(names(edited))] : []),
  ];
}

export function describePurpose(settings: Settings, units: UnitSettings): string[] {
  return listPurposeChanges(settings).map(({ key, part, before, after }) => {
    const name = text.names[key];
    if (settings.edits[key]) return text.purposeEdited(name);
    return text.purposeEffect(name, part === 'red' ? text.limitPart : text.cautionPart, formatMeasure(key, after, units), formatMeasure(key, before, units));
  });
}
