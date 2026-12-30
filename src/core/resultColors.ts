import type { Level } from './types';

export type ResultLevel = Exclude<Level, 'none'>;
export type ResultColors = Record<ResultLevel, string>;

export interface OwnColors {
  id: string;
  name: string;
  colors: ResultColors;
}

export type ReadyName = 'standard' | 'soft' | 'ocean' | 'dusk' | 'vivid' | 'colourblind';

export const readyColors: Record<ReadyName, ResultColors> = {
  standard: { green: '#1B7F3B', yellow: '#FFD54A', red: '#B3261E' },
  soft: { green: '#4A7758', yellow: '#EBCB7E', red: '#A34E43' },
  ocean: { green: '#0F6F78', yellow: '#F6C667', red: '#B0355A' },
  dusk: { green: '#245A43', yellow: '#D9A441', red: '#7A2230' },
  vivid: { green: '#22C55E', yellow: '#FACC15', red: '#EF4444' },
  // Blue, light yellow and dark orange stay apart with every common kind of colour blindness.
  colourblind: { green: '#0B6FB8', yellow: '#FFE066', red: '#A63603' },
};
export const readyNames = Object.keys(readyColors) as ReadyName[];
const isReady = (name: string): name is ReadyName => name in readyColors;

export const NO_DATA_COLOR = '#5B6570';

interface ColorChoice {
  resultColors: string; // the name of a ready-made theme or the id of own colours
  ownColors: OwnColors[];
  accessibility: { colourblind: boolean };
}

// The name or id of the theme in use. Colourblind mode leaves the chosen theme in place, so it comes back afterwards.
export function themeInUse({ resultColors, ownColors, accessibility }: ColorChoice): string {
  if (accessibility.colourblind) return 'colourblind';
  return isReady(resultColors) || ownColors.some(({ id }) => id === resultColors) ? resultColors : 'standard';
}

export function resultColorsOf(choice: ColorChoice): ResultColors {
  const theme = themeInUse(choice);
  return isReady(theme) ? readyColors[theme] : choice.ownColors.find(({ id }) => id === theme)!.colors;
}

// Red, green and blue from 0 to 1, as the amount of light.
const toLight = (color: string) => [1, 3, 5].map((start) => {
  const part = parseInt(color.slice(start, start + 2), 16) / 255;
  return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
});

// The contrast between two colours, as defined by WCAG.
export function contrast(first: string, second: string): number {
  const brightness = (color: string) => {
    const [red, green, blue] = toLight(color);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [darker, lighter] = [brightness(first), brightness(second)].sort((one, other) => one - other);
  return (lighter + 0.05) / (darker + 0.05);
}

const TEXT_CONTRAST = 4.5;

// White where it can be read, and else dark. Pure black is only needed for a few colours in between.
export const textOn = (back: string) =>
  ['#FFFFFF', '#1F1A00'].find((text) => contrast(text, back) >= TEXT_CONTRAST) ?? '#000000';

export interface Hsl {
  hue: number; // 0 to 360
  saturation: number; // 0 to 1
  light: number; // 0 to 1
}

export function toHsl(color: string): Hsl {
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16) / 255);
  const highest = Math.max(red, green, blue);
  const range = highest - Math.min(red, green, blue);
  const light = highest - range / 2;
  if (range === 0) return { hue: 0, saturation: 0, light };
  const sixth = highest === red ? (green - blue) / range : highest === green ? 2 + (blue - red) / range : 4 + (red - green) / range;
  return { hue: (sixth * 60 + 360) % 360, saturation: range / (1 - Math.abs(2 * light - 1)), light };
}

export function fromHsl({ hue, saturation, light }: Hsl): string {
  const reach = saturation * Math.min(light, 1 - light);
  const part = (offset: number) => {
    const place = (offset + hue / 30) % 12;
    const value = light - reach * Math.max(-1, Math.min(place - 3, 9 - place, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${part(0)}${part(8)}${part(4)}`.toUpperCase();
}

const LIGHT_STEP = 0.01;

// The same colour, darker or lighter only as far as it needs to stand out from everything behind it.
export function standOut(color: string, behind: string[], lowest: number): string {
  const direction = contrast(behind[0], '#000000') > contrast(behind[0], '#FFFFFF') ? -1 : 1;
  const hsl = toHsl(color);
  let result = color;
  while (behind.some((back) => contrast(result, back) < lowest) && hsl.light > 0 && hsl.light < 1) {
    hsl.light = Math.min(1, Math.max(0, hsl.light + direction * LIGHT_STEP));
    result = fromHsl(hsl);
  }
  return result;
}

// The place of a colour in Oklab, where equal distances look about equally different. https://bottosson.github.io/posts/oklab/
function toOklab(color: string): number[] {
  const [red, green, blue] = toLight(color);
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ];
}

const difference = (first: string, second: string) => {
  const other = toOklab(second);
  return Math.hypot(...toOklab(first).map((value, index) => value - other[index]));
};

// Orange and red are this close. Closer colours are easy to mix up on a small tile in the sun.
const LEAST_DIFFERENCE = 0.15;
// Grey needs less, because a colour next to it is still a colour.
const LEAST_DIFFERENCE_FROM_GREY = 0.06;

export const isTooAlike = (first: string, second: string) => difference(first, second) < LEAST_DIFFERENCE;

// The first two results that could be mistaken for each other, worst pair first.
export function findAlike({ green, yellow, red }: ResultColors): [ResultLevel, Level] | null {
  if (isTooAlike(yellow, red)) return ['yellow', 'red'];
  if (isTooAlike(green, red)) return ['green', 'red'];
  if (isTooAlike(green, yellow)) return ['green', 'yellow'];
  const grey = ([['green', green], ['yellow', yellow], ['red', red]] as const).find(([, color]) => difference(color, NO_DATA_COLOR) < LEAST_DIFFERENCE_FROM_GREY);
  return grey ? [grey[0], 'none'] : null;
}

// Buttons are blue as well, so the app needs to know when a result is.
export const hasBlue = (colors: ResultColors) => Object.values(colors).some((color) => {
  const { hue, saturation } = toHsl(color);
  return hue >= 195 && hue <= 250 && saturation > 0.3;
});
