import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';

interface IconButtonProps {
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string; // read out by screen readers
  color: string;
  disabled?: boolean;
  onPress: () => void;
}

export function IconButton({ icon, label, color, disabled = false, onPress }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
      hitSlop={6} onPress={onPress} style={({ pressed }) => [styles.button, (pressed || disabled) && styles.faded]}
    >
      <MaterialCommunityIcons name={icon} color={color} size={24} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  faded: { opacity: 0.35 },
});
