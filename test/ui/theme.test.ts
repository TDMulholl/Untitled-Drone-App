import { contrast, readyColors } from '../../src/core/resultColors';
import { getColors } from '../../src/ui/theme';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

const themes = Object.entries(readyColors).flatMap(([name, colors]) => [[name, 'light', getColors(false, colors)], [name, 'dark', getColors(true, colors)]] as const);

test.each(themes)('buttons and switches stand out with %s colours in %s mode', (_name, _mode, colors) => {
  // 3 to 1 for shapes and 4.5 to 1 for text.
  for (const behind of [colors.card, colors.page]) {
    expect(contrast(colors.controlBorder, behind)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.accent, behind)).toBeGreaterThanOrEqual(3);
  }
  expect(contrast(colors.text, colors.control)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.accent, colors.control)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.accent, colors.titleBar)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.good, colors.card)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
  for (const track of [colors.switchOn, colors.switchOff]) {
    expect(contrast('#FFFFFF', track)).toBeGreaterThanOrEqual(3);
    expect(contrast(track, colors.card)).toBeGreaterThanOrEqual(3);
  }
});

test('buttons are blue, unless a result is', () => {
  expect(getColors(false, readyColors.standard).accent).toBe('#0B5CAD');
  expect(getColors(false, readyColors.colourblind).accent).toBe('#3D4A57');
  expect(getColors(true, { ...readyColors.dusk, red: '#3B82F6' }).accent).toBe('#C3CED8');
});
