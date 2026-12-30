import type { Settings } from './assess';
import type { DroneSpec, Edits, LimitKey } from './limits';

// A drone flown before, with the limits that the pilot changed by hand for it.
export interface RecentDrone {
  drone: DroneSpec;
  edits: Edits;
}

const MAX_RECENT = 3; // besides the one in use
// These limits depend on the drone. The others stay as they are when the drone changes.
const DRONE_KEYS: LimitKey[] = ['wind', 'gust', 'tempLow', 'tempHigh'];

const pick = (edits: Edits, isWanted: (key: LimitKey) => boolean): Edits =>
  Object.fromEntries(Object.entries(edits).filter(([key]) => isWanted(key as LimitKey)));
const isDroneKey = (key: LimitKey) => DRONE_KEYS.includes(key);

const isSame = (first: DroneSpec, second: DroneSpec) => first.id === second.id && first.make === second.make && first.model === second.model;

// The list after the drone in use is changed for the next one. The newest comes first.
export function rememberDrone(recent: RecentDrone[], { drone, edits }: Pick<Settings, 'drone' | 'edits'>, next: DroneSpec): RecentDrone[] {
  if (!drone) return recent.filter((other) => !isSame(other.drone, next));
  const others = recent.filter((other) => !isSame(other.drone, drone));
  return [{ drone, edits: pick(edits, isDroneKey) }, ...others].filter((other) => !isSame(other.drone, next)).slice(0, MAX_RECENT);
}

interface Drones {
  settings: Settings;
  recentDrones: RecentDrone[];
}

// Goes back to a drone from the list, with its own limits.
export function switchDrone<Data extends Drones>(data: Data, { drone, edits }: RecentDrone): Data {
  const { settings, recentDrones } = data;
  return {
    ...data, recentDrones: rememberDrone(recentDrones, settings, drone),
    settings: { ...settings, drone, edits: { ...pick(settings.edits, (key) => !isDroneKey(key)), ...edits } },
  };
}
