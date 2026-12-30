import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text } from 'react-native';

import { strings } from '../strings/en';
import { shortPlace } from './places';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';

interface PlaceButtonProps {
  name: string;
  color: string;
  onPress: () => void;
}

// The town with an arrow, which opens the list of saved places.
export function PlaceButton({ name, color, onPress }: PlaceButtonProps) {
  return (
    <Tappable
      accessibilityRole="button" accessibilityLabel={strings.now.changePlace(shortPlace(name))} hitSlop={6} onPress={onPress}
      style={[styles.button, { borderColor: color }]}
    >
      <MaterialCommunityIcons name="map-marker" size={18} color={color} />
      <Text numberOfLines={1} style={[styles.name, { color }]}>{name.split(',')[0]}</Text>
      <MaterialCommunityIcons name="chevron-down" size={20} color={color} />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, maxWidth: '100%', minHeight: 34,
    borderRadius: 18, borderWidth: 1.5, paddingLeft: 8, paddingRight: 6,
  },
  name: { flexShrink: 1, ...TEXT.body, fontWeight: '700' },
});
