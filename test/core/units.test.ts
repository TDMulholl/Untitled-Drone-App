import {
  formatDistance, formatHeight, formatRain, formatTemperature, formatWind,
  parseDistance, parseHeight, parseRain, parseTemperature, parseWind,
} from '../../src/core/units';

test('wind in each unit', () => {
  expect(formatWind(10, 'kmh')).toBe('36 km/h');
  expect(formatWind(10, 'mph')).toBe('22 mph');
  expect(formatWind(10, 'kn')).toBe('19 kn');
  expect(formatWind(10.7, 'ms')).toBe('10.7 m/s');
});

test('height, temperature, distance and rain', () => {
  expect(formatHeight(122, 'ft')).toBe('400 ft');
  expect(formatHeight(1500, 'm')).toBe('1,500 m');
  expect(formatTemperature(-0.2, 'c')).toBe('0°C');
  expect(formatTemperature(20, 'f')).toBe('68°F');
  expect(formatDistance(500, 'km')).toBe('500 m');
  expect(formatDistance(1500, 'km')).toBe('1.5 km');
  expect(formatDistance(1609.344, 'mi')).toBe('1.0 mi');
  expect(formatRain(0.2, 'mm')).toBe('0.2 mm');
  expect(formatRain(0.2, 'in')).toBe('0.008 in');
});

test('typed values are read back into internal units', () => {
  expect(parseWind('36', 'kmh')).toBeCloseTo(10);
  expect(parseHeight('400', 'ft')).toBeCloseTo(121.92);
  expect(parseHeight('1,500', 'm')).toBe(1500);
  expect(parseTemperature('-4', 'f')).toBeCloseTo(-20);
  expect(parseDistance('0.5', 'km')).toBe(500);
  expect(parseRain('1', 'in')).toBeCloseTo(25.4);
});

test('a comma can be the decimal mark', () => {
  expect(parseDistance('0,5', 'km')).toBe(500);
});

test.each(['', '  ', 'abc', '12abc', '1.2.3'])('text that is not a number gives nothing: "%s"', (text) => {
  expect(parseWind(text, 'kmh')).toBeNull();
});
