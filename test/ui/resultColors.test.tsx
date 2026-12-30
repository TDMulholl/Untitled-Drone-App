import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { readyColors } from '../../src/core/resultColors';
import type { SavedData } from '../../src/data/backup';
import { loadData } from '../../src/data/store';
import { strings } from '../../src/strings/en';
import { ColourblindSwitch } from '../../src/ui/ColourblindSwitch';
import { ResultColorsCard } from '../../src/ui/ResultColorsCard';
import { renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));

const text = strings.resultColors;
const sunset = { id: 'own-1', name: 'Sunset', colors: { green: '#2F6F62', yellow: '#F2B84B', red: '#9B2C4D' } };
const backOf = (element: ReturnType<typeof screen.getByText>) => StyleSheet.flatten(element.props.style).backgroundColor;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const slot = (level: 'green' | 'yellow' | 'red') => screen.getByRole('radio', { name: strings.levels[level] });
const pickSwatch = (color: string) => fireEvent.press(screen.getByRole('radio', { name: text.swatches.find((swatch) => swatch.color === color)!.name }));

async function show(saved: Partial<SavedData> = {}) {
  await renderWithData(<><ResultColorsCard /><ColourblindSwitch /></>, saved);
  await fireEvent.press(await screen.findByRole('button', { name: text.change }));
}

test('a ready-made theme is used at once', async () => {
  await show();
  expect(screen.getAllByRole('radio')).toHaveLength(6);
  expect(screen.getByRole('radio', { name: 'Standard' }).props.accessibilityState).toEqual({ checked: true });
  await fireEvent.press(screen.getByRole('radio', { name: 'Ocean' }));
  expect(screen.getByRole('radio', { name: 'Ocean' }).props.accessibilityState).toEqual({ checked: true });
  await press(strings.close);
  const card = within(screen.getByTestId('result-colors-card'));
  expect(card.getByText('Ocean')).toBeTruthy();
  expect(backOf(card.getByText(strings.levels.red))).toBe(readyColors.ocean.red);
  await waitFor(async () => expect((await loadData()).resultColors).toBe('ocean'));
});

test('the switch in Accessibility and the Colourblind theme are the same thing', async () => {
  await show({ resultColors: 'ocean' });
  await fireEvent.press(screen.getByRole('radio', { name: 'Colourblind' }));
  await press(strings.close);
  const isOn = () => screen.getByRole('switch', { name: strings.settings.colourblind }).props.value;
  expect(isOn()).toBe(true);
  // Turning it off brings the theme from before back.
  await fireEvent(screen.getByRole('switch', { name: strings.settings.colourblind }), 'valueChange', false);
  expect(screen.getByText('Ocean')).toBeTruthy();
  await fireEvent(screen.getByRole('switch', { name: strings.settings.colourblind }), 'valueChange', true);
  await press(text.change);
  expect(screen.getByRole('radio', { name: 'Colourblind' }).props.accessibilityState).toEqual({ checked: true });
  await fireEvent.press(screen.getByRole('radio', { name: 'Soft' }));
  await press(strings.close);
  expect(isOn()).toBe(false);
});

test('own colours can be made, named and used', async () => {
  await show();
  await press(text.make);
  await fireEvent.changeText(screen.getByLabelText(text.name), 'Sunset');
  await fireEvent.press(slot('green'));
  await pickSwatch('#0F6F78');
  await fireEvent.press(slot('red'));
  await pickSwatch('#7A2230');
  await press(text.save);
  expect(screen.getByRole('radio', { name: 'Sunset' }).props.accessibilityState).toEqual({ checked: true });
  await waitFor(async () => expect((await loadData()).ownColors).toEqual([
    { id: expect.any(String), name: 'Sunset', colors: { ...readyColors.standard, green: '#0F6F78', red: '#7A2230' } },
  ]));
});

test('colours that look alike cannot be saved', async () => {
  await show();
  await press(text.make);
  await fireEvent.press(slot('red'));
  await pickSwatch('#FACC15');
  expect(screen.getByText(text.alike('Caution', 'Over limit'))).toBeTruthy();
  expect(screen.getByRole('button', { name: text.save }).props.accessibilityState).toEqual({ disabled: true });
  await pickSwatch('#7A2230');
  expect(screen.getByRole('button', { name: text.save }).props.accessibilityState).toEqual({ disabled: false });
});

test('the sliders reach colours that are not in the list', async () => {
  await show();
  await press(text.make);
  await fireEvent.press(slot('green'));
  await fireEvent(screen.getByTestId('hue-slider'), 'valueChange', 280);
  await fireEvent(screen.getByTestId('light-slider'), 'valueChange', 0.3);
  await press(text.save);
  await waitFor(async () => expect((await loadData()).ownColors[0].colors.green).toMatch(/^#[0-9A-F]{6}$/));
  expect((await loadData()).ownColors[0].colors.green).not.toBe(readyColors.standard.green);
});

test('own colours can be changed, and deleted after a question', async () => {
  await show({ ownColors: [sunset], resultColors: sunset.id });
  await press(text.edit('Sunset'));
  await fireEvent.changeText(screen.getByLabelText(text.name), 'Dawn');
  await press(text.save);
  expect(screen.getByRole('radio', { name: 'Dawn' })).toBeTruthy();
  expect(screen.queryByRole('radio', { name: 'Sunset' })).toBeNull();
  await press(text.edit('Dawn'));
  await press(text.remove);
  await press(text.keep);
  await press(text.remove);
  await press(text.confirmRemove);
  expect(screen.queryByRole('radio', { name: 'Dawn' })).toBeNull();
  expect(screen.getByRole('radio', { name: 'Standard' }).props.accessibilityState).toEqual({ checked: true });
});
