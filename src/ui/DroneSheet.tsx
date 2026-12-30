import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { DroneSpec } from '../core/limits';
import { switchDrone, type RecentDrone } from '../core/recentDrones';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { describeDrone, droneName } from './describe';
import { Button, SPACE, Words } from './kit';
import { Sheet } from './Sheet';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors } from './theme';

const text = strings.now;

function DroneChoice({ drone, isInUse, onPress }: { drone: DroneSpec; isInUse: boolean; onPress: () => void }) {
  const colors = useColors();
  const { units } = useSavedData().saved;
  const facts = [describeDrone(drone, units), isInUse && text.inUse].filter(Boolean).join(', ');
  return (
    <Tappable
      accessibilityRole="radio" accessibilityState={{ checked: isInUse }} accessibilityLabel={`${droneName(drone)}, ${facts}`} onPress={onPress}
      style={[styles.choice, { backgroundColor: colors.card, borderColor: isInUse ? colors.accent : colors.border }, isInUse && styles.inUse]}
    >
      <MaterialCommunityIcons name="quadcopter" size={28} color={colors.accent} />
      <View style={styles.words}>
        <Words style={styles.name}>{droneName(drone)}</Words>
        <Words kind="muted" style={TEXT.small}>{facts}</Words>
      </View>
      <MaterialCommunityIcons name={isInUse ? 'check' : 'chevron-right'} size={24} color={colors.accent} />
    </Tappable>
  );
}

// The drone in use and the last few before it, to switch without the make and model lists.
export function DroneSheet({ onClose }: { onClose: () => void }) {
  const { saved, update } = useSavedData();
  const { drone } = saved.settings;
  const use = (recent: RecentDrone) => {
    update((current) => switchDrone(current, recent));
    onClose();
  };
  const pickAnother = () => {
    onClose();
    router.push('/drone/make');
  };
  return (
    <Sheet title={text.switchDrone} onClose={onClose}>
      {drone && <DroneChoice isInUse drone={drone} onPress={onClose} />}
      {saved.recentDrones.map((recent) => (
        <DroneChoice key={`${recent.drone.id} ${recent.drone.model}`} isInUse={false} drone={recent.drone} onPress={() => use(recent)} />
      ))}
      <Button kind="plain" label={text.pickAnotherDrone} onPress={pickAnother} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  choice: { flexDirection: 'row', alignItems: 'center', gap: SPACE, minHeight: 60, borderRadius: 14, borderWidth: 1, padding: SPACE },
  inUse: { borderWidth: 2, padding: SPACE - 1 },
  words: { flex: 1 },
  name: { fontWeight: '600' },
});
