import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { strings } from '../strings/en';
import { shortPlace } from './places';

interface PlaceButtonProps {
  name: string;
  color: string;
  onPress: () => void;
}

// The town with an arrow, which opens the list of saved places.
export function PlaceButton({ name, color, onPress }: PlaceButtonProps) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={strings.now.changePlace(shortPlace(name))} hitSlop={6} onPress={onPress}
      style={({ pressed }) => [styles.button, { borderColor: color }, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name="map-marker" size={18} color={color} />
      <Text numberOfLines={1} style={[styles.name, { color }]}>{name.split(',')[0]}</Text>
      <MaterialCommunityIcons name="chevron-down" size={20} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, maxWidth: '100%', minHeight: 34,
    borderRadius: 18, borderWidth: 1.5, paddingLeft: 8, paddingRight: 6,
  },
  name: { flexShrink: 1, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.6 },
});
