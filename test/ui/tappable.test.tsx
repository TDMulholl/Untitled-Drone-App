import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { Button, Choices, LinkText } from '../../src/ui/kit';
import { Tappable } from '../../src/ui/Tappable';
import { renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

const styleOf = (name: string | RegExp) => StyleSheet.flatten(screen.getByLabelText(name).props.style);
const touch = async (name: string) => {
  await fireEvent(screen.getByLabelText(name), 'responderGrant', { nativeEvent: {}, currentTarget: { measure: () => undefined }, persist: () => undefined });
};

test('a touched control fades, and an untouched one does not', async () => {
  await render(<Tappable accessibilityLabel="Hour" style={{ width: 40 }}><Text>12:00</Text></Tappable>);
  expect(styleOf('Hour')).toEqual({ width: 40 });
  await touch('Hour');
  expect(styleOf('Hour')).toEqual({ width: 40, opacity: 0.6 });
});

test('choices, links and buttons all fade when touched', async () => {
  await renderWithData(
    <>
      <Button label="Save" onPress={jest.fn()} />
      <LinkText label="Licence" detail="Opens a page" onPress={jest.fn()} />
      <Choices options={[{ value: 'a', label: 'First' }]} selected="a" onSelect={jest.fn()} />
    </>,
  );
  await screen.findByLabelText('Save');
  for (const name of ['Save', 'Licence', 'First']) {
    await touch(name);
    expect(styleOf(name).opacity).toBe(0.6);
  }
});

test('a disabled button turns grey instead of fading', async () => {
  await renderWithData(<><Button label="On" onPress={jest.fn()} /><Button label="Off" disabled onPress={jest.fn()} /></>);
  await screen.findByLabelText('Off');
  expect(styleOf('Off').opacity).toBeUndefined();
  expect(styleOf('Off').backgroundColor).not.toBe(styleOf('On').backgroundColor);
});
