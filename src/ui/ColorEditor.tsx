import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Slider from '@react-native-community/slider';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { findAlike, fromHsl, toHsl, type Hsl, type OwnColors, type ResultColors, type ResultLevel } from '../core/resultColors';
import { MAX_COLORS_NAME_LENGTH } from '../data/backup';
import { strings } from '../strings/en';
import { Button, Field, SPACE, Words } from './kit';
import { getLevelColors } from './levelColors';
import { Sheet } from './Sheet';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors } from './theme';

const text = strings.resultColors;
const levels = ['green', 'yellow', 'red'] as const;
const PER_ROW = 8;
const rows = Array.from({ length: Math.ceil(text.swatches.length / PER_ROW) }, (_unused, row) => text.swatches.slice(row * PER_ROW, (row + 1) * PER_ROW));
// Lighter or darker than this, every colour looks white or black.
const DARKEST = 0.15;
const LIGHTEST = 0.85;
// A grey has no hue to change, so the slider gives it some colour.
const LEAST_SATURATION = 0.5;
const HUES = [0, 60, 120, 180, 240, 300, 360];

interface ColorSliderProps {
  label: string;
  testID: string;
  value: number;
  lowest: number;
  highest: number;
  track: string[]; // the colours along it
  onChange: (value: number) => void;
}

function ColorSlider({ label, testID, value, lowest, highest, track, onChange }: ColorSliderProps) {
  const colors = useColors();
  return (
    <View style={styles.slider}>
      <Words kind="muted" style={styles.sliderName}>{label}</Words>
      <View style={styles.sliderSpace}>
        <LinearGradient colors={track as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.track} />
        <Slider
          testID={testID} accessibilityLabel={label} style={styles.thumbArea} minimumValue={lowest} maximumValue={highest} value={value}
          minimumTrackTintColor="transparent" maximumTrackTintColor="transparent" thumbTintColor={colors.text} onValueChange={onChange}
        />
      </View>
    </View>
  );
}

interface ColorEditorProps {
  own: OwnColors | null; // null for new ones
  startColors: ResultColors;
  onSave: (own: OwnColors) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

// Makes or changes the pilot's own result colours. Colours that could be mistaken for each other can't be saved.
export function ColorEditor({ own, startColors, onSave, onRemove, onClose }: ColorEditorProps) {
  const colors = useColors();
  const [name, setName] = useState(own?.name ?? text.newName);
  const [level, setLevel] = useState<ResultLevel>('green');
  // Kept as hue and lightness, so the sliders don't lose their place when a colour is rounded.
  const [chosen, setChosen] = useState<Record<ResultLevel, Hsl>>(() => ({ green: toHsl(startColors.green), yellow: toHsl(startColors.yellow), red: toHsl(startColors.red) }));
  const [isRemoving, setIsRemoving] = useState(false);

  const result: ResultColors = { green: fromHsl(chosen.green), yellow: fromHsl(chosen.yellow), red: fromHsl(chosen.red) };
  const levelColors = getLevelColors(result);
  const alike = findAlike(result);
  const current = chosen[level];
  const change = (next: Partial<Hsl>) => setChosen((before) => ({ ...before, [level]: { ...before[level], ...next } }));
  const save = () => onSave({ id: own?.id ?? `own-${Date.now().toString(36)}`, name: name.trim() || text.newName, colors: result });

  return (
    <Sheet title={text.editorTitle} onClose={onClose}>
      <Field label={text.name} value={name} onChangeText={setName} maxLength={MAX_COLORS_NAME_LENGTH} />
      <View style={styles.slots}>
        {levels.map((slot) => (
          <Tappable
            key={slot} accessibilityRole="radio" accessibilityLabel={strings.levels[slot]} accessibilityState={{ checked: slot === level }}
            onPress={() => setLevel(slot)} style={[styles.ring, { borderColor: slot === level ? colors.text : 'transparent' }]}
          >
            <Text style={[styles.slot, { backgroundColor: levelColors[slot].back, color: levelColors[slot].text }]}>{strings.levels[slot]}</Text>
          </Tappable>
        ))}
      </View>
      <Words kind="muted">{text.colorFor(strings.levels[level])}</Words>
      <View style={styles.swatches}>
        {rows.map((row) => (
          <View key={row[0].color} style={styles.swatchRow}>
            {row.map(({ color, name: colorName }) => {
              const isChosen = color === result[level];
              return (
                <Tappable
                  key={color} accessibilityRole="radio" accessibilityLabel={colorName} accessibilityState={{ checked: isChosen }} hitSlop={3}
                  onPress={() => change(toHsl(color))} style={[styles.swatch, { backgroundColor: color, borderColor: colors.border }]}
                >
                  {isChosen && <MaterialCommunityIcons name="check" size={22} color={levelColors[level].text} />}
                </Tappable>
              );
            })}
          </View>
        ))}
      </View>
      <View>
        <ColorSlider
          label={text.anyColor} testID="hue-slider" value={current.hue} lowest={0} highest={360}
          track={HUES.map((hue) => fromHsl({ hue, saturation: 0.65, light: 0.5 }))}
          onChange={(hue) => change({ hue, saturation: Math.max(LEAST_SATURATION, current.saturation) })}
        />
        <ColorSlider
          label={text.lightness} testID="light-slider" value={current.light} lowest={DARKEST} highest={LIGHTEST}
          track={[DARKEST, 0.5, LIGHTEST].map((light) => fromHsl({ ...current, light }))} onChange={(light) => change({ light })}
        />
      </View>
      {alike && <Words kind="warning">{alike[1] === 'none' ? text.likeNoData(strings.levels[alike[0]]) : text.alike(strings.levels[alike[0]], strings.levels[alike[1]])}</Words>}
      <Button label={text.save} disabled={alike !== null} onPress={save} />
      {own && !isRemoving && <Button kind="plain" label={text.remove} onPress={() => setIsRemoving(true)} />}
      {own && isRemoving && (
        <>
          <Words>{text.askRemove(own.name)}</Words>
          <View style={styles.slots}>
            <View style={styles.half}><Button kind="plain" label={text.keep} onPress={() => setIsRemoving(false)} /></View>
            <View style={styles.half}><Button kind="plain" label={text.confirmRemove} onPress={() => onRemove(own.id)} /></View>
          </View>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  slots: { flexDirection: 'row', gap: SPACE / 2 },
  half: { flex: 1 },
  ring: { flex: 1, borderWidth: 3, borderRadius: 16, padding: 2 },
  slot: { borderRadius: 11, overflow: 'hidden', paddingHorizontal: 4, paddingVertical: 12, textAlign: 'center', ...TEXT.note, fontWeight: '600' },
  swatches: { gap: SPACE / 2 },
  swatchRow: { flexDirection: 'row', gap: SPACE / 2 },
  swatch: { flex: 1, height: 40, borderRadius: 9, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  slider: { flexDirection: 'row', alignItems: 'center', gap: SPACE },
  sliderName: { width: 96 },
  sliderSpace: { flex: 1, justifyContent: 'center' },
  // As wide as the way of the slider's thumb, which stops a little before both ends.
  track: { position: 'absolute', left: 14, right: 14, height: 14, borderRadius: 7 },
  thumbArea: { height: 44 },
});
