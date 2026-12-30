import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { groupDays } from '../../src/ui/days';
import { TimeBar } from '../../src/ui/TimeBar';
import { makeForecast, renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

// Noon on Saturday 2 January, for 14 days.
const days = groupDays(makeForecast({ hourCount: 336 }));
const picked = jest.fn();

function Bar({ start = 0, stepsPerHour = 4, isShort }: { start?: number; stepsPerHour?: number; isShort?: boolean }) {
  const [position, setPosition] = useState(start);
  const select = (next: number) => { picked(next); setPosition(next); };
  return <TimeBar days={days} position={position} moment="now" label={String(position)} stepsPerHour={stepsPerHour} onSelect={select} isShort={isShort} />;
}

const bar = () => screen.getByTestId('time-bar');
// One point of the screen is one hour of the seven days in view.
async function show(props: Parameters<typeof Bar>[0] = {}) {
  picked.mockClear();
  await renderWithData(<Bar {...props} />);
  await fireEvent(bar(), 'layout', { nativeEvent: { layout: { width: 168, height: 28, x: 0, y: 0 } } });
}
const touch = (x: number, timestamp: number) => ({ nativeEvent: { locationX: x, pageX: x, pageY: 10, timestamp } });
const firstShown = () => StyleSheet.flatten(screen.getByTestId('bar-track').props.style).left;

// Moves in small parts, like a finger does.
async function drag(from: number, to: number, msPerPoint: number) {
  await fireEvent(bar(), 'responderGrant', touch(from, 0));
  const step = Math.sign(to - from) * 2;
  for (let x = from + step; step > 0 ? x <= to : x >= to; x += step) {
    await fireEvent(bar(), 'responderMove', touch(x, Math.abs(x - from) * msPerPoint));
  }
  await fireEvent(bar(), 'responderRelease', touch(to, 10_000));
}
const last = () => picked.mock.lastCall?.[0];

test('seven of the 14 days are in view', async () => {
  await show();
  expect(StyleSheet.flatten(screen.getByTestId('bar-track').props.style).width).toBe('200%');
  expect(firstShown()).toBe('0%');
});

test('a fast drag follows the finger in full hours', async () => {
  await show();
  await drag(20, 80, 1);
  expect(last()).toBe(60);
  expect(firstShown()).toBe('0%');
});

test('a slow drag moves in steps of 15 minutes', async () => {
  await show({ start: 5 });
  await drag(20, 40, 50);
  expect(picked.mock.calls.map(([position]) => position)).toEqual([5.25, 5.5, 5.75, 6]);
});

test('a slow drag on a bar of hours moves one hour at a time', async () => {
  await show({ start: 5, stepsPerHour: 1 });
  await drag(20, 40, 50);
  expect(last()).toBe(9);
});

test('at the end of the days in view, the bar scrolls along to the last day', async () => {
  await show();
  await drag(0, 160, 1);
  expect(last()).toBe(160);
  // Half a day stays in view ahead of the mark.
  expect(parseFloat(firstShown())).toBeCloseTo((-(160 + 12 - 168) / 168) * 100);
  await drag(0, 168, 1);
  await drag(0, 100, 1);
  expect(last()).toBe(335);
  expect(firstShown()).toBe('-100%');
});

test('it scrolls back the same way', async () => {
  await show({ start: 335 });
  expect(firstShown()).toBe('-100%');
  await drag(168, 0, 1);
  await drag(168, 0, 1);
  expect(last()).toBe(0);
  expect(firstShown()).toBe('0%');
});

test('a tap picks the hour under the finger, also after scrolling', async () => {
  await show({ start: 335 });
  await fireEvent(bar(), 'responderGrant', touch(30.5, 0));
  await fireEvent(bar(), 'responderRelease', touch(30.5, 80));
  expect(last()).toBe(168 + 30);
});

test('the bubble shows the time and stays inside the bar at both ends', async () => {
  await show();
  const left = () => StyleSheet.flatten(screen.getByTestId('bar-bubble').props.style).left;
  expect(screen.getByText('0')).toBeTruthy();
  expect(left()).toBe(0);
  await drag(0, 168, 1);
  await drag(0, 168, 1);
  expect(left()).toBe(168 - 64);
});

test('day names fit on one line', async () => {
  await show();
  expect(screen.getByText('Sun 3')).toBeTruthy();
});

test('on short screens a day is one letter', async () => {
  await show({ isShort: true });
  expect(screen.queryByText('Sun 3')).toBeNull();
  expect(screen.getAllByTestId('day-letter').slice(0, 4).map((node) => node.props.children)).toEqual(['S', 'S', 'M', 'T']);
});
