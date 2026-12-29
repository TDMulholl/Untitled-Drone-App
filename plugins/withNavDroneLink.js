// Lets the app see if NAV Drone is installed. Android hides other apps unless they are named here.
const { withAndroidManifest } = require('expo/config-plugins');

const NAV_DRONE = 'ca.navcanada.navdrone';

module.exports = (config) =>
  withAndroidManifest(config, (modConfig) => {
    const { manifest } = modConfig.modResults;
    const queries = (manifest.queries ?? []).filter((query) => !query.package);
    manifest.queries = [...queries, { package: [{ $: { 'android:name': NAV_DRONE } }] }];
    return modConfig;
  });
