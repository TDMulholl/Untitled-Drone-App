import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import { Tappable } from './Tappable';

interface IconButtonProps {
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string; // read out by screen readers
  color: string;
  disabled?: boolean;
  onPress: () => void;
}

export function IconButton({ icon, label, color, disabled = false, onPress }: IconButtonProps) {
  return (
    <Tappable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
      hitSlop={6} onPress={onPress} style={[styles.button, disabled && styles.disabled]}
    >
      <MaterialCommunityIcons name={icon} color={color} size={24} />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
});
