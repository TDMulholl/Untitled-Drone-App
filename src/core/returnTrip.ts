import { batteryReserve, type DroneSpec, type Style } from './limits';
import type { HourWeather, WindAtHeight } from './types';
import { gustAt, temperatureAt, windAt } from './wind';

export interface DirectionResult {
  bearingDeg: number;
  status: 'ok' | 'slow' | 'no';
  reason: 'wind' | 'battery' | null;
  outSeconds: number | null;
  backSeconds: number | null;
  longestDistanceM: number;
}

export interface ReturnTrip {
  directions: DirectionResult[];
  worst: DirectionResult;
  notEnoughBatteryForHeight: boolean;
}

export interface ReturnTripInput {
  drone: DroneSpec;
  style: Style;
  hour: HourWeather;
  heightM: number;
  distanceM: number;
}

const BEARINGS = [0, 45, 90, 135, 180, 225, 270, 315];
const REAL_FLYING_SHARE = 0.75;
const CLIMB_SPEED_MS = 4;
const TOO_SLOW_MS = 2;
const SLOW_RETURN_MS = 4;

// Speed over the ground on one leg. Null when the crosswind is too strong to hold the line.
// Headwind and crosswind use the gust, and tailwind uses the average, so a gust never helps.
export function groundSpeed(droneMs: number, bearingDeg: number, wind: WindAtHeight, gustMs: number): number | null {
  const angle = ((wind.directionDeg - bearingDeg) * Math.PI) / 180;
  const crosswind = gustMs * Math.sin(angle);
  if (Math.abs(crosswind) >= droneMs) return null;
  const headwindShare = Math.cos(angle);
  const headwind = headwindShare * (headwindShare > 0 ? gustMs : wind.speedMs);
  return Math.sqrt(droneMs ** 2 - crosswind ** 2) - headwind;
}

function coldFactor(tempC: number): number {
  if (tempC > 10) return 1;
  if (tempC >= 0) return 0.9;
  return tempC >= -10 ? 0.8 : 0.7;
}

// Seconds left for flying out and back. Below zero when the climb alone uses too much battery.
export function usableSeconds(drone: DroneSpec, style: Style, tempAtHeightC: number, heightM: number): number {
  const flyingSeconds = drone.flightTimeMin * 60 * REAL_FLYING_SHARE;
  const climbAndDescent = (2 * heightM) / CLIMB_SPEED_MS;
  return flyingSeconds * coldFactor(tempAtHeightC) * (1 - batteryReserve(style)) - climbAndDescent;
}

function checkDirection(
  bearingDeg: number, droneMs: number, wind: WindAtHeight, gustMs: number, usable: number, distanceM: number,
): DirectionResult {
  if (usable <= 0) {
    return { bearingDeg, status: 'no', reason: 'battery', outSeconds: null, backSeconds: null, longestDistanceM: 0 };
  }
  const speedOut = groundSpeed(droneMs, bearingDeg, wind, gustMs);
  const speedBack = groundSpeed(droneMs, (bearingDeg + 180) % 360, wind, gustMs);
  const secondsAt = (speed: number | null) => (speed === null || speed < TOO_SLOW_MS ? null : distanceM / speed);
  const outSeconds = secondsAt(speedOut);
  const backSeconds = secondsAt(speedBack);
  if (speedOut === null || speedBack === null || outSeconds === null || backSeconds === null) {
    return { bearingDeg, status: 'no', reason: 'wind', outSeconds, backSeconds, longestDistanceM: 0 };
  }
  const longestDistanceM = usable / (1 / speedOut + 1 / speedBack);
  const shared = { bearingDeg, outSeconds, backSeconds, longestDistanceM };
  if (distanceM > longestDistanceM) return { ...shared, status: 'no', reason: 'battery' };
  return { ...shared, status: speedBack < SLOW_RETURN_MS ? 'slow' : 'ok', reason: null };
}

const severity = { ok: 0, slow: 1, no: 2 };

function isWorse(first: DirectionResult, second: DirectionResult): boolean {
  if (first.status !== second.status) return severity[first.status] > severity[second.status];
  // A leg with no time can't be flown at all, so it counts as the longest.
  return (first.backSeconds ?? Infinity) > (second.backSeconds ?? Infinity);
}

export function checkReturnTrip({ drone, style, hour, heightM, distanceM }: ReturnTripInput): ReturnTrip | null {
  const wind = windAt(hour.winds, heightM);
  const gustMs = gustAt(hour, heightM);
  if (!wind || gustMs === null || hour.tempC === null) return null;
  const usable = usableSeconds(drone, style, temperatureAt(hour.tempC, heightM), heightM);
  const directions = BEARINGS.map((bearingDeg) =>
    checkDirection(bearingDeg, drone.normalSpeedMs, wind, gustMs, usable, distanceM));
  const worst = directions.reduce((worstSoFar, direction) => (isWorse(direction, worstSoFar) ? direction : worstSoFar));
  return { directions, worst, notEnoughBatteryForHeight: usable <= 0 };
}
