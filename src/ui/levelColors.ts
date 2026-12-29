import type { Level } from '../core/types';

// Background and text for each status. The same in both themes, so a colour always means the same thing.
export const levelColors: Record<Level, { back: string; text: string }> = {
  green: { back: '#1B7F3B', text: '#FFFFFF' },
  yellow: { back: '#FFD54A', text: '#1F1A00' },
  red: { back: '#B3261E', text: '#FFFFFF' },
  none: { back: '#5B6570', text: '#FFFFFF' },
};
