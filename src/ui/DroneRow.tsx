import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { formatTemperature, formatWind } from '../core/units';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, SPACE, Words } from './kit';
import { useColors } from './theme';

const text = strings.now;

// The drone in use, its main limits, and the way to change it.
export function DroneRow() {
  const colors = useColors();
  const { settings, units } = useSavedData().saved;
  const { drone, style } = settings;
  const name = drone ? `${drone.make} ${drone.model}`.trim() || strings.dronePicker.customTitle : text.noDrone;
  const facts = drone
    ? `${text.droneFacts(formatWind(drone.maxWindMs, units.wind), formatTemperature(drone.minTempC, units.temperature).replace(/°.*/, ''), formatTemperature(drone.maxTempC, units.temperature))}, ${strings.styles[style]}`
    : text.generalLimits;
  return (
    <View style={styles.row}>
      <MaterialCommunityIcons name="quadcopter" size={28} color={colors.accent} />
      <View style={styles.words}>
        <Words kind="heading" style={styles.name}>{name}</Words>
        <Words kind="muted" style={styles.facts}>{facts}</Words>
      </View>
      <Button
        isSmall kind={drone ? 'plain' : 'main'} label={drone ? text.switchDrone : text.pickDrone} onPress={() => router.push('/drone/make')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE - 2 },
  words: { flex: 1 },
  name: { fontSize: 16 },
  facts: { fontSize: 12, lineHeight: 16 },
});
