import {
  contrast, findAlike, fromHsl, hasBlue, isTooAlike, NO_DATA_COLOR, readyColors, resultColorsOf, standOut, textOn, toHsl,
} from '../../src/core/resultColors';
import { defaultData } from '../../src/data/backup';
import { strings } from '../../src/strings/en';

const swatches = strings.resultColors.swatches.map(({ color }) => color);

test.each(Object.entries(readyColors))('the %s colours are easy to read and to tell apart', (_name, colors) => {
  for (const color of Object.values(colors)) expect(contrast(color, textOn(color))).toBeGreaterThanOrEqual(4.5);
  expect(findAlike(colors)).toBeNull();
});

test('text can be read on any colour', () => {
  for (let hue = 0; hue < 360; hue += 10) {
    for (let light = 0.15; light <= 0.85; light += 0.05) {
      const color = fromHsl({ hue, saturation: 0.8, light });
      expect(contrast(color, textOn(color))).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test('two colours that look alike are found, also next to the grey of no data', () => {
  const colors = { green: '#2F6F62', yellow: '#F2B84B', red: '#9B2C4D' };
  expect(findAlike(colors)).toBeNull();
  expect(findAlike({ ...colors, red: '#D9A441' })).toEqual(['yellow', 'red']);
  expect(findAlike({ ...colors, green: '#5F6A74' })).toEqual(['green', 'none']);
  expect(isTooAlike('#1B7F3B', '#1B7F3B')).toBe(true);
});

test('every colour to pick from is different, and none looks like no data', () => {
  expect(new Set(swatches).size).toBe(24);
  for (const color of swatches) expect(findAlike({ green: color, yellow: '#FFFFFF', red: '#000000' })).toBeNull();
});

test('a colour survives the sliders unchanged', () => {
  for (const color of swatches) expect(fromHsl(toHsl(color))).toBe(color);
});

test('a colour is made lighter or darker only as far as needed', () => {
  expect(standOut('#1B7F3B', ['#FFFFFF'], 4.5)).toBe('#1B7F3B');
  for (const behind of ['#FFFFFF', '#1B232B']) {
    for (const color of [...swatches, NO_DATA_COLOR]) expect(contrast(standOut(color, [behind], 4.5), behind)).toBeGreaterThanOrEqual(4.5);
  }
});

test('blue results are noticed, because buttons are blue too', () => {
  expect(hasBlue(readyColors.colourblind)).toBe(true);
  for (const name of ['standard', 'soft', 'ocean', 'dusk', 'vivid'] as const) expect(hasBlue(readyColors[name])).toBe(false);
});

test('colourblind mode goes before the chosen theme, which comes back after it', () => {
  const ocean = { ...defaultData, resultColors: 'ocean' };
  expect(resultColorsOf(ocean)).toEqual(readyColors.ocean);
  expect(resultColorsOf({ ...ocean, accessibility: { ...ocean.accessibility, colourblind: true } })).toEqual(readyColors.colourblind);
});

test('own colours are found by their id, and a missing theme is the standard one', () => {
  const own = { id: 'own-1', name: 'Sunset', colors: { green: '#2F6F62', yellow: '#F2B84B', red: '#9B2C4D' } };
  expect(resultColorsOf({ ...defaultData, resultColors: 'own-1', ownColors: [own] })).toEqual(own.colors);
  expect(resultColorsOf({ ...defaultData, resultColors: 'own-1' })).toEqual(readyColors.standard);
});
