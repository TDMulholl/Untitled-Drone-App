import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButton } from './IconButton';
import { Words } from './kit';
import { useColors } from './theme';

interface StepperProps {
  name: ReactNode;
  value: string;
  valueWidth: number; // keeps the buttons in place while the value changes
  lessLabel: string;
  moreLabel: string;
  isLowest: boolean;
  isHighest: boolean;
  onLess: () => void;
  onMore: () => void;
}

// A value between a minus and a plus button.
export function Stepper({ name, value, valueWidth, lessLabel, moreLabel, isLowest, isHighest, onLess, onMore }: StepperProps) {
  const { accent } = useColors();
  return (
    <View style={styles.step}>
      {name}
      <IconButton icon="minus-circle" label={lessLabel} color={accent} disabled={isLowest} onPress={onLess} />
      <Words kind="heading" style={{ minWidth: valueWidth, textAlign: 'center' }}>{value}</Words>
      <IconButton icon="plus-circle" label={moreLabel} color={accent} disabled={isHighest} onPress={onMore} />
    </View>
  );
}

const styles = StyleSheet.create({ step: { flexDirection: 'row', alignItems: 'center' } });
