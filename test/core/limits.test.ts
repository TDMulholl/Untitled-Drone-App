import {
  applyDroneChange, batteryReserve, droneLimits, generalLimits, levelFor, resolveLimits, reviewDroneChange,
  type LimitKey, type Purpose, type Style,
} from '../../src/core/limits';
import { mini4Pro } from './helpers';

const lowerIsWorse: LimitKey[] = ['visibility', 'tempLow', 'satellites'];
const allKeys = Object.keys(generalLimits) as LimitKey[];

test('general limits', () => {
  expect(generalLimits.wind.yellow * 3.6).toBeCloseTo(20);
  expect(generalLimits.wind.red! * 3.6).toBeCloseTo(35);
  expect(generalLimits.gust.yellow * 3.6).toBeCloseTo(28);
  expect(generalLimits.gust.red! * 3.6).toBeCloseTo(40);
  expect(generalLimits.rainChance).toMatchObject({ yellow: 20, red: 50 });
  expect(generalLimits.rainAmount).toMatchObject({ yellow: 0.1, red: 0.2 });
  expect(generalLimits.visibility).toMatchObject({ yellow: 8, red: 5 });
  expect(generalLimits.tempLow).toMatchObject({ yellow: 5, red: -5 });
  expect(generalLimits.tempHigh).toMatchObject({ yellow: 35, red: 40 });
  expect(generalLimits.kp).toMatchObject({ yellow: 4, red: null });
  expect(generalLimits.satellites).toMatchObject({ yellow: 12, red: null });
});

test('drone limits for Average', () => {
  const limits = droneLimits(mini4Pro, 'average');
  expect(limits.wind!.yellow).toBeCloseTo(6.02);
  expect(limits.wind!.red).toBeCloseTo(8.03, 1);
  expect(limits.gust!.yellow).toBeCloseTo(7.22);
  expect(limits.gust!.red).toBeCloseTo(9.63);
  expect(limits.tempLow).toMatchObject({ yellow: 0, red: -10, origin: 'drone' });
  expect(limits.tempHigh).toMatchObject({ yellow: 35, red: 40 });
});

test('the gust limit never passes the maker limit', () => {
  expect(droneLimits(mini4Pro, 'confident').gust!.red).toBeCloseTo(10.7);
});

test('photo and video tightens gusts, rain chance and visibility', () => {
  const limits = resolveLimits(mini4Pro, 'average', 'photo', {});
  expect(limits.gust.red).toBeCloseTo(7.7);
  expect(limits.gust.origin).toBe('purpose');
  expect(limits.rainChance).toEqual({ yellow: 20, red: 30, origin: 'purpose' });
  expect(limits.visibility).toEqual({ yellow: 10, red: 5, origin: 'purpose' });
  expect(limits.wind.origin).toBe('drone');
});

test('mapping, inspection and FPV follow the design', () => {
  const plain = resolveLimits(mini4Pro, 'average', 'general', {});
  const mapping = resolveLimits(mini4Pro, 'average', 'mapping', {});
  expect(mapping.wind.red).toBeCloseTo(plain.wind.red! * 0.8);
  expect(mapping.gust.yellow).toBeCloseTo(plain.gust.yellow * 0.8);
  expect(resolveLimits(mini4Pro, 'average', 'inspection', {}).gust.red).toBeCloseTo(plain.gust.red! * 0.7);
  const fpv = resolveLimits(mini4Pro, 'average', 'fpv', {});
  expect(fpv.rainChance.red).toBe(30);
  expect(fpv.visibility.yellow).toBe(10);
  expect(fpv.gust).toEqual(plain.gust);
});

test('a purpose never loosens a limit', () => {
  for (const purpose of ['photo', 'mapping', 'inspection', 'fpv'] as Purpose[]) {
    for (const style of ['cautious', 'average', 'confident'] as Style[]) {
      const plain = resolveLimits(mini4Pro, style, 'general', {});
      const strict = resolveLimits(mini4Pro, style, purpose, {});
      for (const key of allKeys) {
        const direction = lowerIsWorse.includes(key) ? -1 : 1;
        expect(strict[key].yellow * direction).toBeLessThanOrEqual(plain[key].yellow * direction);
        if (plain[key].red !== null) {
          expect(strict[key].red! * direction).toBeLessThanOrEqual(plain[key].red! * direction);
        }
      }
    }
  }
});

test('a hand edit wins over the purpose', () => {
  const limits = resolveLimits(mini4Pro, 'average', 'photo', { gust: { yellow: 5, red: 6 } });
  expect(limits.gust).toEqual({ yellow: 5, red: 6, origin: 'edited' });
});

test('battery reserve for each style', () => {
  expect([batteryReserve('cautious'), batteryReserve('average'), batteryReserve('confident')]).toEqual([0.4, 0.3, 0.25]);
});

test('the drone review lists only limits that change, and flags a looser old one', () => {
  const next = resolveLimits(null, 'average', 'general', { wind: { yellow: 4.5, red: 6 } });
  const current = resolveLimits(null, 'average', 'general', { wind: { yellow: 7, red: 9 } });
  const review = reviewDroneChange(current, next);
  expect(review.map((item) => item.key)).toEqual(['wind']);
  expect(review[0].currentIsLooser).toBe(true);
  expect(reviewDroneChange(next, current)[0].currentIsLooser).toBe(false);
});

test('a lower visibility limit counts as looser', () => {
  const next = resolveLimits(null, 'average', 'general', {});
  const current = resolveLimits(null, 'average', 'general', { visibility: { yellow: 3, red: 1 } });
  expect(reviewDroneChange(current, next)[0].currentIsLooser).toBe(true);
});

test('unticked limits keep their old values as edits, and ticked ones lose their edit', () => {
  const current = resolveLimits(null, 'average', 'general', { gust: { yellow: 5, red: 6 } });
  const edits = applyDroneChange(current, ['gust'], ['wind', 'gust'], { gust: { yellow: 5, red: 6 }, kp: { yellow: 5, red: null } });
  expect(edits).toEqual({
    wind: { yellow: generalLimits.wind.yellow, red: generalLimits.wind.red },
    kp: { yellow: 5, red: null },
  });
});

test.each([
  ['wind', 5, 'green'], ['wind', 20 / 3.6, 'yellow'], ['wind', 35 / 3.6, 'yellow'], ['wind', 10, 'red'],
  ['visibility', 8, 'green'], ['visibility', 7.9, 'yellow'], ['visibility', 4.9, 'red'],
  ['tempLow', 5, 'green'], ['tempLow', -5, 'yellow'], ['tempLow', -5.1, 'red'],
  ['rainAmount', 0, 'green'], ['rainAmount', 0.2, 'yellow'], ['rainAmount', 0.3, 'red'],
  ['kp', 9, 'yellow'], ['satellites', 0, 'yellow'], ['satellites', 12, 'green'], ['wind', null, 'none'],
] as const)('%s of %s is %s', (key, value, expected) => {
  expect(levelFor(key, value, generalLimits[key])).toBe(expected);
});
