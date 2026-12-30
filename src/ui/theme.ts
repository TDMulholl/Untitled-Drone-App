import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { hasBlue, resultColorsOf, standOut, type ResultColors } from '../core/resultColors';
import { useSavedData } from '../data/SavedDataProvider';

import { getLevelColors } from './levelColors';

interface FixedColors {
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
  titleBar: string; // behind the titles in Settings
  control: string; // the fill of plain buttons and choices
  controlBorder: string;
  switchOn: string;
  switchOff: string;
}

export interface Colors extends FixedColors {
  good: string; // text about a good result
}

const light: FixedColors = {
  page: '#F4F6F8', card: '#FFFFFF', text: '#16202A', muted: '#55616D', border: '#D5DBE1',
  line: '#A3AEB9', night: '#DCE2E8', timeColumn: '#C9DCF0',
  accent: '#0B5CAD', onAccent: '#FFFFFF', warning: '#8A4B00', titleBar: '#E3EEF9',
  control: '#EEF5FC', controlBorder: '#6F7D8A', switchOn: '#0B5CAD', switchOff: '#7A8794',
};
const dark: FixedColors = {
  page: '#0F1419', card: '#1B232B', text: '#EEF2F5', muted: '#A9B4BF', border: '#33404C',
  line: '#4C5B69', night: '#10161B', timeColumn: '#2B4560',
  accent: '#7CB8F2', onAccent: '#0F1419', warning: '#FFC46B', titleBar: '#263F58',
  control: '#263F58', controlBorder: '#8FA3B5', switchOn: '#3D8BDB', switchOff: '#75838F',
};

const lightGreys = { accent: '#3D4A57', titleBar: '#E4E8EC', timeColumn: '#D3D9DF', control: '#F1F4F6', switchOn: '#3D4A57' };
const darkGreys = { accent: '#C3CED8', titleBar: '#34414D', timeColumn: '#3A4753', control: '#34414D', switchOn: '#8594A2' };

// Buttons and headings are blue, so they turn grey when a result is blue, as in Colourblind mode.
const themes = { light, dark, lightGrey: { ...light, ...lightGreys }, darkGrey: { ...dark, ...darkGreys } };

export function getColors(isDark: boolean, resultColors: ResultColors): Colors {
  const isGrey = hasBlue(resultColors);
  const colors = isDark ? (isGrey ? themes.darkGrey : themes.dark) : isGrey ? themes.lightGrey : themes.light;
  return { ...colors, good: standOut(resultColors.green, [colors.card, colors.page], 4.5) };
}

export function useTheme(): { colors: Colors; isDark: boolean } {
  const phoneTheme = useColorScheme();
  const { saved } = useSavedData();
  const isDark = saved.theme === 'system' ? phoneTheme === 'dark' : saved.theme === 'dark';
  const resultColors = resultColorsOf(saved);
  const colors = useMemo(() => getColors(isDark, resultColors), [isDark, resultColors]);
  return { colors, isDark };
}

export const useColors = () => useTheme().colors;

export function useLevelColors() {
  const resultColors = resultColorsOf(useSavedData().saved);
  return useMemo(() => getLevelColors(resultColors), [resultColors]);
}
