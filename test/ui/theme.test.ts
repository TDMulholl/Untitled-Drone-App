import { themes } from '../../src/ui/theme';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

// The contrast between two colours, as defined by WCAG.
function contrast(first: string, second: string): number {
  const brightness = (color: string) => {
    const [red, green, blue] = [1, 3, 5].map((start) => {
      const part = parseInt(color.slice(start, start + 2), 16) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [darker, lighter] = [brightness(first), brightness(second)].sort((one, other) => one - other);
  return (lighter + 0.05) / (darker + 0.05);
}

test.each(Object.entries(themes))('buttons and switches stand out in the %s theme', (_name, colors) => {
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
