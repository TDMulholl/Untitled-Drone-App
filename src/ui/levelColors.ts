import type { MeasureLevel } from '../core/assess';
import { NO_DATA_COLOR, readyColors, textOn, type ResultColors } from '../core/resultColors';
import type { Level } from '../core/types';

export type LevelColors = Record<Level, { back: string; text: string }>;

const withText = (back: string) => ({ back, text: textOn(back) });

// Background and text for each status. The same in light and dark, so a colour always means the same thing.
export const getLevelColors = ({ green, yellow, red }: ResultColors = readyColors.standard): LevelColors =>
  ({ green: withText(green), yellow: withText(yellow), red: withText(red), none: withText(NO_DATA_COLOR) });

export const worstOf = (first: MeasureLevel, second: MeasureLevel): MeasureLevel =>
  (['red', 'yellow', 'none', 'green', 'off'] as const).find((level) => first === level || second === level) ?? 'none';

export const hasColor = (level: MeasureLevel | undefined): level is Level => level !== undefined && level !== 'off';
