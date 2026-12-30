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
  good: string; // text about a good result
  titleBar: string; // behind the titles in Settings
  control: string; // the fill of plain buttons and choices
  controlBorder: string;
  switchOn: string;
  switchOff: string;
}

const light: Colors = {
  page: '#F4F6F8', card: '#FFFFFF', text: '#16202A', muted: '#55616D', border: '#D5DBE1',
  line: '#A3AEB9', night: '#DCE2E8', timeColumn: '#C9DCF0',
  accent: '#0B5CAD', onAccent: '#FFFFFF', warning: '#8A4B00', good: '#1B7F3B', titleBar: '#E3EEF9',
  control: '#EEF5FC', controlBorder: '#6F7D8A', switchOn: '#0B5CAD', switchOff: '#7A8794',
};
const dark: Colors = {
  page: '#0F1419', card: '#1B232B', text: '#EEF2F5', muted: '#A9B4BF', border: '#33404C',
  line: '#4C5B69', night: '#10161B', timeColumn: '#2B4560',
  accent: '#7CB8F2', onAccent: '#0F1419', warning: '#FFC46B', good: '#6FCF8A', titleBar: '#263F58',
  control: '#263F58', controlBorder: '#8FA3B5', switchOn: '#3D8BDB', switchOff: '#75838F',
};

const lightGreys = { accent: '#3D4A57', good: '#0B6FB8', titleBar: '#E4E8EC', timeColumn: '#D3D9DF', control: '#F1F4F6', switchOn: '#3D4A57' };
const darkGreys = { accent: '#C3CED8', good: '#7CB8F2', titleBar: '#34414D', timeColumn: '#3A4753', control: '#34414D', switchOn: '#8594A2' };

// Blue means good in Colourblind mode, so buttons and headings turn grey there.
export const themes = { light, dark, 'light colourblind': { ...light, ...lightGreys }, 'dark colourblind': { ...dark, ...darkGreys } };

export function useTheme(): { colors: Colors; isDark: boolean } {
  const phoneTheme = useColorScheme();
  const { saved } = useSavedData();
  const isDark = saved.theme === 'system' ? phoneTheme === 'dark' : saved.theme === 'dark';
  const name = isDark ? 'dark' : 'light';
  return { colors: themes[saved.accessibility.colourblind ? `${name} colourblind` as const : name], isDark };
}

export const useColors = () => useTheme().colors;
export const useLevelColors = () => getLevelColors(useSavedData().saved.accessibility.colourblind);
