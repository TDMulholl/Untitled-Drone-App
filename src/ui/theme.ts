import { useColorScheme } from 'react-native';

import { useSavedData } from '../data/SavedDataProvider';

import { getLevelColors } from './levelColors';

export interface Colors {
  page: string;
  card: string;
  text: string;
  muted: string;
  border: string;
  line: string; // between table rows
  night: string;
  timeColumn: string;
  accent: string;
  onAccent: string;
  warning: string;
}

const light: Colors = {
  page: '#F4F6F8', card: '#FFFFFF', text: '#16202A', muted: '#55616D', border: '#D5DBE1',
  line: '#A3AEB9', night: '#DCE2E8', timeColumn: '#C9DCF0',
  accent: '#0B5CAD', onAccent: '#FFFFFF', warning: '#8A4B00',
};
const dark: Colors = {
  page: '#0F1419', card: '#1B232B', text: '#EEF2F5', muted: '#A9B4BF', border: '#33404C',
  line: '#4C5B69', night: '#10161B', timeColumn: '#2B4560',
  accent: '#7CB8F2', onAccent: '#0F1419', warning: '#FFC46B',
};

const lightGreys = { accent: '#3D4A57', timeColumn: '#D3D9DF' };
const darkGreys = { accent: '#C3CED8', timeColumn: '#3A4753' };

export function useTheme(): { colors: Colors; isDark: boolean } {
  const phoneTheme = useColorScheme();
  const { saved } = useSavedData();
  const isDark = saved.theme === 'system' ? phoneTheme === 'dark' : saved.theme === 'dark';
  const colors = isDark ? dark : light;
  // Blue means good in Colourblind mode, so buttons and headings turn grey there.
  const greys = isDark ? darkGreys : lightGreys;
  return { colors: saved.accessibility.colourblind ? { ...colors, ...greys } : colors, isDark };
}

export const useColors = () => useTheme().colors;
export const useLevelColors = () => getLevelColors(useSavedData().saved.accessibility.colourblind);
