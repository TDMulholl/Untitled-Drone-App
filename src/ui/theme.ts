import { useColorScheme } from 'react-native';

import type { Level } from '../core/types';
import { useSavedData } from '../data/SavedDataProvider';

export interface Colors {
  page: string;
  card: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  onAccent: string;
  warning: string;
}

const light: Colors = {
  page: '#F4F6F8', card: '#FFFFFF', text: '#16202A', muted: '#55616D', border: '#D5DBE1',
  accent: '#0B5CAD', onAccent: '#FFFFFF', warning: '#8A4B00',
};
const dark: Colors = {
  page: '#0F1419', card: '#1B232B', text: '#EEF2F5', muted: '#A9B4BF', border: '#33404C',
  accent: '#7CB8F2', onAccent: '#0F1419', warning: '#FFC46B',
};

// Background and text for each status. The same in both themes, so a colour always means the same thing.
export const levelColors: Record<Level, { back: string; text: string }> = {
  green: { back: '#1B7F3B', text: '#FFFFFF' },
  yellow: { back: '#FFD54A', text: '#1F1A00' },
  red: { back: '#B3261E', text: '#FFFFFF' },
  none: { back: '#5B6570', text: '#FFFFFF' },
};

export function useTheme(): { colors: Colors; isDark: boolean } {
  const phoneTheme = useColorScheme();
  const { saved } = useSavedData();
  const isDark = saved.theme === 'system' ? phoneTheme === 'dark' : saved.theme === 'dark';
  return { colors: isDark ? dark : light, isDark };
}

export const useColors = () => useTheme().colors;
