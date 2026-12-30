import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { formatTemperature, formatWind } from '../core/units';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, SPACE, Words } from './kit';
import { openNavDrone } from './navDrone';
import { useColors } from './theme';

const text = strings.now;
const ONE_LINE_WIDTH = 600;
const TOUCH_SPACE = 4;

// The drone in use, its main limits, and the ways to change it and to check airspace.
export function DroneRow() {
  const colors = useColors();
  const { settings, units } = useSavedData().saved;
  const { drone, style } = settings;
  const { width, fontScale } = useWindowDimensions();
  // The buttons get their own line on phones.
  const isOneLine = width / Math.max(1, fontScale) >= ONE_LINE_WIDTH;
  const name = drone ? `${drone.make} ${drone.model}`.trim() || strings.dronePicker.customTitle : text.noDrone;
  const facts = drone
    ? `${text.droneFacts(formatWind(drone.maxWindMs, units.wind), formatTemperature(drone.minTempC, units.temperature).replace(/°.*/, ''), formatTemperature(drone.maxTempC, units.temperature))}, ${strings.styles[style]}`
    : text.generalLimits;
  return (
    <View style={[styles.box, styles.touchSpace, isOneLine && styles.row]}>
      <View style={[styles.row, isOneLine && styles.grow]}>
        <MaterialCommunityIcons name="quadcopter" size={28} color={colors.accent} />
        <View style={styles.grow}>
          <Words kind="heading" style={styles.name}>{name}</Words>
          <Words kind="muted" style={styles.facts}>{facts}</Words>
        </View>
      </View>
      <View style={[styles.row, styles.buttons]}>
        <View style={!isOneLine && styles.grow}>
          <Button
            isSmall touchSpace={TOUCH_SPACE} kind={drone ? 'plain' : 'main'} label={drone ? text.switchDrone : text.pickDrone} onPress={() => router.push('/drone/make')}
          />
        </View>
        <View style={!isOneLine && styles.grow}>
          <Button isSmall touchSpace={TOUCH_SPACE} kind="plain" label={strings.navDrone.open} onPress={openNavDrone} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: SPACE / 2 },
  // Invisible room, so a touch just above or below the buttons still counts.
  touchSpace: { paddingBottom: TOUCH_SPACE, marginBottom: -TOUCH_SPACE },
  buttons: { paddingVertical: TOUCH_SPACE, marginVertical: -TOUCH_SPACE },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE - 2 },
  grow: { flex: 1 },
  name: { fontSize: 16 },
  facts: { fontSize: 12, lineHeight: 16 },
});
