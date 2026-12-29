import type { MeasureLevel } from '../core/assess';
import type { Level } from '../core/types';

export type LevelColors = Record<Level, { back: string; text: string }>;

// Background and text for each status. The same in light and dark, so a colour always means the same thing.
const standard: LevelColors = {
  green: { back: '#1B7F3B', text: '#FFFFFF' },
  yellow: { back: '#FFD54A', text: '#1F1A00' },
  red: { back: '#B3261E', text: '#FFFFFF' },
  none: { back: '#5B6570', text: '#FFFFFF' },
};

// Blue, light yellow and dark orange stay apart with every common kind of colour blindness.
const colourblind: LevelColors = {
  ...standard,
  green: { back: '#0B6FB8', text: '#FFFFFF' },
  yellow: { back: '#FFE066', text: '#1F1A00' },
  red: { back: '#A63603', text: '#FFFFFF' },
};

export const getLevelColors = (isColourblind: boolean) => (isColourblind ? colourblind : standard);

export const worstOf = (first: MeasureLevel, second: MeasureLevel): MeasureLevel =>
  (['red', 'yellow', 'none', 'green', 'off'] as const).find((level) => first === level || second === level) ?? 'none';

export const hasColor = (level: MeasureLevel | undefined): level is Level => level !== undefined && level !== 'off';
