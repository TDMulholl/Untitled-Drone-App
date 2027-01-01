import { cardSpacing } from '../../src/ui/cardSpacing';
import { letterHeight } from '../../src/ui/letterSpace';
import { TEXT } from '../../src/ui/textSizes';

const phone: Parameters<typeof cardSpacing>[0] = { isShort: false, fontScale: 1, result: TEXT.result, hasExtraLine: false, hasAgeLine: false };
const sizes = {
  'a normal phone': phone,
  'a slim phone': { ...phone, result: TEXT.slimResult },
  'a short phone': { ...phone, isShort: true, result: TEXT.slimResult },
  'large text': { ...phone, fontScale: 1.3, hasAgeLine: true },
};

describe.each(Object.entries(sizes))('on %s', (_name, size) => {
  test('the place is as far from the top edge as the flight window is from the bottom edge', () => {
    const spacing = cardSpacing(size);
    expect(spacing.paddingTop + (spacing.topRow - spacing.place) / 2).toBeCloseTo(spacing.paddingBottom);
  });

  test('the result is in the middle between the place and the flight window', () => {
    const spacing = cardSpacing({ ...size, hasAgeLine: false });
    const letters = letterHeight(size.result.fontSize) * size.fontScale;
    const flightWindowTop = spacing.height - spacing.paddingBottom - spacing.button;
    const lettersTop = spacing.paddingBottom + spacing.place + spacing.aboveLetters;
    expect(flightWindowTop - lettersTop - letters).toBeCloseTo(spacing.aboveLetters);
  });

  test('an extra line does not change the height', () => {
    expect(cardSpacing({ ...size, hasExtraLine: true }).height).toBe(cardSpacing(size).height);
  });
});

test('an extra line leaves the result where it is, except on a short phone without room for it', () => {
  const move = (size: typeof phone) => cardSpacing({ ...size, hasExtraLine: true }).aboveLetters - cardSpacing(size).aboveLetters;
  expect(move(phone)).toBe(0);
  expect(move(sizes['a slim phone'])).toBe(0);
  expect(move(sizes['a short phone'])).toBeLessThan(0);
});

test('an extra line has the same space above and below it', () => {
  for (const size of Object.values(sizes)) {
    const spacing = cardSpacing({ ...size, hasExtraLine: true, hasAgeLine: false });
    const used = spacing.paddingBottom + spacing.place + spacing.aboveLetters + (letterHeight(size.result.fontSize) + letterHeight(TEXT.small.fontSize)) * size.fontScale;
    const flightWindowTop = spacing.height - spacing.paddingBottom - spacing.button;
    expect(flightWindowTop - used).toBeCloseTo(2 * spacing.aroundExtraLine);
  }
});

test('a message of two lines fits in large text without a higher card', () => {
  for (const fontScale of [1.15, 1.3, 1.5]) {
    const spacing = cardSpacing({ ...phone, result: TEXT.slimResult, fontScale });
    expect(spacing.messageRoom).toBeGreaterThanOrEqual(2 * TEXT.heading.lineHeight * fontScale);
  }
});
