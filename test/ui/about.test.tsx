import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { readFileSync } from 'fs';
import { openApplication } from 'expo-intent-launcher';
import { Linking, StyleSheet, Text } from 'react-native';

import AboutScreen from '../../src/app/about';
import LicencesScreen from '../../src/app/licences';
import PrivacyScreen from '../../src/app/privacy';
import licences from '../../src/data/licences.json';
import { loadData } from '../../src/data/store';
import { credits } from '../../src/strings/credits';
import { strings } from '../../src/strings/en';
import { DisclaimerGate } from '../../src/ui/DisclaimerGate';
import { readyColors } from '../../src/core/resultColors';
import { getLevelColors } from '../../src/ui/levelColors';
import { openNavDrone } from '../../src/ui/navDrone';
import { renderWithData } from './helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock('expo-intent-launcher', () => ({ openApplication: jest.fn() }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.1.0' } } }));

const packageFile = jest.requireActual('../../package.json') as { dependencies: Record<string, string> };
const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

beforeEach(() => jest.clearAllMocks());

test('the first start shows the disclaimer, and only "I understand" opens the app', async () => {
  const gate = <DisclaimerGate><Text>The app</Text></DisclaimerGate>;
  await renderWithData(gate);
  await screen.findByText(strings.disclaimer.title);
  for (const line of strings.disclaimer.lines) expect(screen.getByText(line)).toBeTruthy();
  expect(screen.queryByText('The app')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: strings.disclaimer.accept }));
  expect(screen.getByText('The app')).toBeTruthy();
  await waitFor(async () => expect((await loadData()).disclaimerAcceptedAt).not.toBeNull());
});

test('it is not shown again', async () => {
  await renderWithData(<DisclaimerGate><Text>The app</Text></DisclaimerGate>, { disclaimerAcceptedAt: '2026-12-29T00:00:00.000Z' });
  await screen.findByText('The app');
  expect(screen.queryByText(strings.disclaimer.title)).toBeNull();
});

test('About shows the version, the disclaimer and every credit with its link', async () => {
  await renderWithData(<AboutScreen />);
  expect(screen.getByText(strings.about.version('0.1.0'))).toBeTruthy();
  for (const line of strings.disclaimer.lines) expect(screen.getByText(line)).toBeTruthy();
  const names = credits.map(({ name }) => name);
  expect(names).toEqual(expect.arrayContaining(['Open-Meteo', 'NOAA', 'CelesTrak', 'OpenFreeMap', 'OpenMapTiles', 'OpenStreetMap']));
  for (const { name, url } of credits) {
    await fireEvent.press(screen.getByRole('link', { name }));
    expect(openURL).toHaveBeenLastCalledWith(url);
  }
});

test('the privacy text names every service the app contacts', async () => {
  await renderWithData(<PrivacyScreen />);
  const shown = strings.privacy.sections.flatMap(({ lines }) => lines).join(' ');
  for (const service of ['Open-Meteo', 'OpenFreeMap', 'NOAA', 'CelesTrak', 'GitHub', 'Environment and Climate Change Canada']) expect(shown).toContain(service);
  for (const { title } of strings.privacy.sections) expect(screen.getByText(title)).toBeTruthy();
});

test('the licence list covers every package in the app', async () => {
  const listed = licences.flatMap(({ packages }) => packages.map((entry) => entry.replace(/ [^ ]+$/, '')));
  expect(listed.sort()).toEqual(Object.keys(packageFile.dependencies).sort());
  await renderWithData(<LicencesScreen />);
  expect(screen.getByText(/satellite\.js/)).toBeTruthy();
});

test('the button opens NAV Drone', () => {
  openNavDrone();
  expect(openApplication).toHaveBeenCalledWith('ca.navcanada.navdrone');
  expect(openURL).not.toHaveBeenCalled();
});

test('without NAV Drone, its Play Store page opens', () => {
  (openApplication as jest.Mock).mockImplementationOnce(() => { throw new Error('not installed'); });
  openNavDrone();
  expect(openURL).toHaveBeenCalledWith('https://play.google.com/store/apps/details?id=ca.navcanada.navdrone');
});

test('the policy in docs matches the one in the app', () => {
  const policy = readFileSync('docs/privacy-policy.md', 'utf8');
  for (const { title, lines } of strings.privacy.sections) for (const line of [title, ...lines]) expect(policy).toContain(line);
});

test('the first start offers colourblind mode, which stays on', async () => {
  await renderWithData(<DisclaimerGate><Text>The app</Text></DisclaimerGate>, { disclaimerAcceptedAt: null });
  const colourOf = () => StyleSheet.flatten(screen.getByText(strings.levels.green).props.style).backgroundColor;
  expect(await screen.findByText(strings.settings.colourblind)).toBeTruthy();
  expect(colourOf()).toBe(getLevelColors().green.back);
  await fireEvent(screen.getByRole('switch', { name: strings.settings.colourblind }), 'valueChange', true);
  expect(colourOf()).toBe(getLevelColors(readyColors.colourblind).green.back);
  await fireEvent.press(screen.getByRole('button', { name: strings.disclaimer.accept }));
  expect(screen.getByText('The app')).toBeTruthy();
  await waitFor(async () => expect((await loadData()).accessibility.colourblind).toBe(true));
});
