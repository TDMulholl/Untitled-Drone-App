import { fireEvent, screen, within } from '@testing-library/react-native';
import { FlatList, StyleSheet } from 'react-native';

import ForecastScreen from '../../src/app/(tabs)/forecast';
import { usePlaceForecast } from '../../src/data/usePlaceForecast';
import { strings } from '../../src/strings/en';
import { groupDays } from '../../src/ui/days';
import { makeForecast, renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('../../src/data/usePlaceForecast');
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));

const MIDNIGHT = '2027-01-02T05:00:00.000Z';

async function show(options: Parameters<typeof makeForecast>[0] = {}) {
  const data = makeForecast({ hourCount: 336, startTime: MIDNIGHT, ...options });
  (usePlaceForecast as jest.Mock).mockReturnValue({ data, loading: false, refresh: jest.fn() });
  await renderWithData(<ForecastScreen />);
  await screen.findByText('Ottawa, Ontario, Canada');
  return data;
}

test('hours are grouped into 14 days of the place, with the last seven at low confidence', () => {
  const days = groupDays(makeForecast({ hourCount: 336, startTime: MIDNIGHT }));
  expect(days).toHaveLength(14);
  expect(days[0]).toMatchObject({ dayKey: '2027-01-02', title: 'Sat 2 Jan', isLowConfidence: false });
  expect(days.every((day) => day.hours.length === 24)).toBe(true);
  expect(days.map((day) => day.isLowConfidence)).toEqual([...Array(7).fill(false), ...Array(7).fill(true)]);
});

test('later days count from today, even late in the evening', () => {
  const days = groupDays(makeForecast({ hourCount: 313, startTime: '2027-01-03T04:00:00.000Z' }));
  expect(days[0].hours).toHaveLength(1);
  expect(days[6].isLowConfidence).toBe(false);
  expect(days[7].isLowConfidence).toBe(true);
});

test('the clock change day has 23 rows', () => {
  const days = groupDays(makeForecast({ hourCount: 47, startTime: '2027-03-14T05:00:00.000Z' }));
  expect(days.map((day) => day.hours.length)).toEqual([23, 24]);
});

test('the timeline shows every day', async () => {
  await show();
  expect(screen.getAllByLabelText(/^Show /)).toHaveLength(14);
  expect(screen.getAllByText(strings.forecast.lowConfidence).length).toBeGreaterThan(0);
});

test('columns are in the order of the design', async () => {
  await show();
  const header = screen.getAllByTestId('table-header')[0];
  expect(within(header).getAllByText(/./).map((node) => node.props.children)).toEqual([
    'Hour', 'Wind', 'Gusts', 'Temp', 'Rain chance', 'Rain', 'Cloud', 'Visibility', 'Satellites', 'Kp', 'Good to fly?',
  ]);
});

test('missing values and night hours are marked', async () => {
  await show({ change: () => ({ visibilityKm: null }) });
  expect(screen.getAllByText('No data').length).toBeGreaterThan(0);
  expect(screen.getAllByLabelText(/^0:00, night/).length).toBeGreaterThan(0);
  expect(screen.queryByLabelText(/^12:00, night/)).toBeNull();
});

test('tapping a day scrolls to its table', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
  await show();
  await fireEvent.press(screen.getByLabelText('Show Sat 9 Jan'));
  // Seven days before it, each with a title and 24 hours.
  expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ index: 7 * 25 }));
});

test('an expired forecast shows no colours', async () => {
  await show({ freshness: 'expired', ageMinutes: 1500 });
  expect(screen.getByText(strings.now.expired)).toBeTruthy();
  expect(screen.queryAllByLabelText(/^Show /)).toHaveLength(0);
});

test('timeline bars differ in height, not only in colour', async () => {
  const levels = [{}, { visibilityKm: null }, { gust10Ms: 20 }];
  await show({ hourCount: 24, change: (index) => levels[index % 3] });
  const heights = screen.getAllByTestId('timeline-bar').slice(12, 15).map((bar) => StyleSheet.flatten(bar.props.style).height as number);
  expect(heights[0]).toBeGreaterThan(heights[1]);
  expect(heights[1]).toBeGreaterThan(heights[2]);
});
