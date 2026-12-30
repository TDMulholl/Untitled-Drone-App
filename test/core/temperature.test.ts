import { assessHour } from '../../src/core/assess';
import { quarterWeather } from '../../src/core/quarters';
import { coldestTemperature, temperatureAt } from '../../src/core/temperature';
import { defaultData } from '../../src/data/backup';
import { makeHour } from './helpers';

const warmAbove = [{ heightM: 80, differenceC: 4 }, { heightM: 120, differenceC: 6 }];
const extras = { kp: 2, satellites: 30, isDaylight: true };

test('the difference with the ground comes from the forecast', () => {
  const hour = makeHour({ tempC: -8, airDifferences: warmAbove });
  expect(temperatureAt(hour, 120)).toBeCloseTo(-2);
  expect(temperatureAt(hour, 100)).toBeCloseTo(-3);
  // Under the lowest height it moves evenly from the ground, which is measured at 2 m.
  expect(temperatureAt(hour, 41)).toBeCloseTo(-6);
});

test('above the highest height, air is 6.5 degrees colder for each 1,000 m', () => {
  expect(temperatureAt(makeHour({ tempC: 0, airDifferences: warmAbove }), 1120)).toBeCloseTo(-0.5);
});

test('without a forecast for the air above, 6.5 degrees for each 1,000 m is used from the ground', () => {
  expect(temperatureAt(makeHour({ tempC: 20 }), 1000)).toBeCloseTo(13.5);
  expect(temperatureAt(makeHour({ tempC: null }), 100)).toBeNull();
});

test('the colder of the ground and the flying height counts', () => {
  expect(coldestTemperature(makeHour({ tempC: -8, airDifferences: warmAbove }), 120)).toEqual({ tempC: -8, isAtGround: true });
  const { tempC, isAtGround } = coldestTemperature(makeHour({ tempC: 10 }), 100);
  expect(tempC).toBeCloseTo(9.35);
  expect(isAtGround).toBe(false);
});

test('cold air at the ground turns the result to caution, even when it is mild at the flying height', () => {
  const settings = { ...defaultData.settings, heightM: 120 };
  const { measures, isTempAtGround, level } = assessHour(makeHour({ tempC: 2, airDifferences: warmAbove }), extras, settings);
  expect(measures.tempLow).toEqual({ value: 2, level: 'yellow' });
  expect(isTempAtGround).toBe(true);
  expect(level).toBe('yellow');
});

test('between two hours the difference moves evenly', () => {
  const hours = [makeHour({ airDifferences: warmAbove }), makeHour({ time: '2027-01-02T18:00:00.000Z', airDifferences: [{ heightM: 80, differenceC: 0 }, { heightM: 120, differenceC: 2 }] })];
  expect(quarterWeather(hours, undefined, 0, 2).weather.airDifferences).toEqual([{ heightM: 80, differenceC: 2 }, { heightM: 120, differenceC: 4 }]);
});
