import { openApplication } from 'expo-intent-launcher';
import { Linking } from 'react-native';

import { strings } from '../strings/en';
import { Button, Words } from './kit';

const PACKAGE_NAME = 'ca.navcanada.navdrone';
const STORE_PAGE = `https://play.google.com/store/apps/details?id=${PACKAGE_NAME}`;

export function NavDroneButton() {
  const open = () => {
    try {
      openApplication(PACKAGE_NAME);
    } catch {
      // NAV Drone isn't installed.
      void Linking.openURL(STORE_PAGE);
    }
  };
  return (
    <>
      <Words kind="muted">{strings.navDrone.note}</Words>
      <Button kind="plain" label={strings.navDrone.open} onPress={open} />
    </>
  );
}
