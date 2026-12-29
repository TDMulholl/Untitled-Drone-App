// Asks Android to redraw the widget every 30 minutes, the shortest interval Android allows.
// expo-widgets turns this off, and then an offline phone would keep showing an old colour.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const OFF = 'android:updatePeriodMillis="0"';
const EVERY_30_MINUTES = 'android:updatePeriodMillis="1800000"';

module.exports = (config) =>
  withDangerousMod(config, ['android', async (modConfig) => {
    const folder = path.join(modConfig.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    const files = fs.readdirSync(folder).map((name) => path.join(folder, name));
    const widgetFiles = files.filter((file) => fs.readFileSync(file, 'utf8').includes(OFF));
    // Stops the build when expo-widgets changes how it writes this file.
    if (widgetFiles.length === 0) throw new Error('No widget file found to set the redraw time in.');
    for (const file of widgetFiles) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(OFF, EVERY_30_MINUTES));
    return modConfig;
  }]);
