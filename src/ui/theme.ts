import { useColorScheme } from 'react-native';

import { useSavedData } from '../data/SavedDataProvider';

export { levelColors } from './levelColors';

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

export function useTheme(): { colors: Colors; isDark: boolean } {
  const phoneTheme = useColorScheme();
  const { saved } = useSavedData();
  const isDark = saved.theme === 'system' ? phoneTheme === 'dark' : saved.theme === 'dark';
  return { colors: isDark ? dark : light, isDark };
}

export const useColors = () => useTheme().colors;
