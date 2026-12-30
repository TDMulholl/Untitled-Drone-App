import Slider from '@react-native-community/slider';
import { useState } from 'react';

import { formatHeight, METRES_PER_FOOT, parseHeight, type HeightUnit } from '../core/units';
import { MAX_HEIGHT_M, MIN_HEIGHT_M } from '../data/backup';
import { strings } from '../strings/en';
import { IconButton } from './IconButton';
import { Button, Card, Field, Words } from './kit';
import { useColors } from './theme';

const LEGAL_HEIGHT_M = 122;
const text = strings.settings;

// Small steps up to the legal height, then large ones, so everyday heights are easy to set.
const LOW_STEPS = Array.from({ length: 23 }, (_unused, index) => MIN_HEIGHT_M + index * 5);
const HIGH_STEPS = Array.from({ length: 14 }, (_unused, index) => 200 + index * 100);
const HEIGHTS = [...LOW_STEPS, LEGAL_HEIGHT_M, ...HIGH_STEPS];

function nearestStep(heightM: number): number {
  const distances = HEIGHTS.map((height) => Math.abs(height - heightM));
  return distances.indexOf(Math.min(...distances));
}

const showHeight = (heightM: number, unit: HeightUnit) => String(Math.round(unit === 'm' ? heightM : heightM / METRES_PER_FOOT));

interface HeightInputProps {
  heightM: number;
  unit: HeightUnit;
  onChange: (heightM: number) => void;
  hasBar?: boolean; // a title bar, for Settings
}

export function HeightInput({ heightM, unit, onChange, hasBar = false }: HeightInputProps) {
  const colors = useColors();
  // Null while the field shows the saved height.
  const [typed, setTyped] = useState<string | null>(null);
  const [isRefused, setIsRefused] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const apply = (newHeightM: number | null) => {
    const isAllowed = newHeightM !== null && newHeightM >= MIN_HEIGHT_M && newHeightM <= MAX_HEIGHT_M;
    setIsRefused(!isAllowed);
    if (!isAllowed) return;
    setTyped(null);
    onChange(newHeightM);
  };

  return (
    <Card bar={hasBar ? { title: text.heightTitle, icon: 'arrow-expand-vertical' } : undefined}>
      <Field
        isNumber label={hasBar ? text.heightAbove : text.height} action={<IconButton icon="information-outline" label={text.heightInfo} color={colors.accent} onPress={() => setShowInfo(!showInfo)} />}
        value={typed ?? showHeight(heightM, unit)} unit={text.unitLabels[unit]} onChangeText={setTyped}
      />
      <Button kind="plain" label={text.set} spokenLabel={`${text.set} ${text.height}`} onPress={() => apply(parseHeight(typed ?? showHeight(heightM, unit), unit))} />
      <Slider
        testID="height-slider" accessibilityLabel={text.heightSlider} style={{ height: 48 }}
        minimumValue={0} maximumValue={HEIGHTS.length - 1} step={1} value={nearestStep(heightM)}
        minimumTrackTintColor={colors.accent} maximumTrackTintColor={colors.muted} thumbTintColor={colors.accent}
        onValueChange={(step) => setTyped(showHeight(HEIGHTS[Math.round(step)], unit))}
        onSlidingComplete={(step) => apply(HEIGHTS[Math.round(step)])}
      />
      {isRefused && <Words kind="warning">{text.heightRange(formatHeight(MIN_HEIGHT_M, unit), formatHeight(MAX_HEIGHT_M, unit))}</Words>}
      {(showInfo || heightM > LEGAL_HEIGHT_M) && <Words kind="warning">{strings.now.legalNote}</Words>}
    </Card>
  );
}
