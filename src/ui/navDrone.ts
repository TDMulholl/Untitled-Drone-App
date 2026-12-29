import { openApplication } from 'expo-intent-launcher';
import { Linking } from 'react-native';

const PACKAGE_NAME = 'ca.navcanada.navdrone';
const STORE_PAGE = `https://play.google.com/store/apps/details?id=${PACKAGE_NAME}`;

export function openNavDrone(): void {
  try {
    openApplication(PACKAGE_NAME);
  } catch {
    // NAV Drone isn't installed.
    void Linking.openURL(STORE_PAGE);
  }
}
