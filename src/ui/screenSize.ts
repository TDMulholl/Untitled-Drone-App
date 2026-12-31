import { useWindowDimensions } from 'react-native';

// All screen sizes that change a layout, in points.
const SHORT_SCREEN = 760; // below this, text and spacing shrink so Preflight still fits
const NARROW = 330;
const SLIM = 375;
const TIGHT = 400;
const WIDE = 600; // tablets

interface ScreenSize {
  isShort: boolean;
  isNarrow: boolean;
  isSlim: boolean; // no room for the largest result
  isTight: boolean; // also true when narrow
  isWide: boolean;
}

// Large text takes more room, so it counts as a narrower screen.
export function useScreenSize(): ScreenSize {
  const { width, height, fontScale } = useWindowDimensions();
  const room = width / Math.max(1, fontScale);
  return { isShort: height < SHORT_SCREEN, isNarrow: room < NARROW, isSlim: room < SLIM, isTight: room < TIGHT, isWide: room >= WIDE };
}
