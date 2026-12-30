import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { readyColors, readyNames, themeInUse, type OwnColors, type ResultColors } from '../core/resultColors';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { ColorEditor } from './ColorEditor';
import { IconButton } from './IconButton';
import { Button, Card, SPACE, Words } from './kit';
import { getLevelColors } from './levelColors';
import { Sheet } from './Sheet';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors, useLevelColors } from './theme';

const text = strings.resultColors;
const levels = ['green', 'yellow', 'red'] as const;

// The three results in their colours.
function Preview({ colors }: { colors: ResultColors }) {
  const levelColors = getLevelColors(colors);
  return (
    <View style={styles.preview}>
      {levels.map((level) => (
        <Text key={level} style={[styles.chip, { backgroundColor: levelColors[level].back, color: levelColors[level].text }]}>{strings.levels[level]}</Text>
      ))}
    </View>
  );
}

interface ThemeRowProps {
  name: string;
  colors: ResultColors;
  isSelected: boolean;
  onSelect: () => void;
  onEdit?: () => void;
}

function ThemeRow({ name, colors, isSelected, onSelect, onEdit }: ThemeRowProps) {
  const { card, border, accent } = useColors();
  return (
    <View style={[styles.row, { backgroundColor: card, borderColor: isSelected ? accent : border }]}>
      <Tappable accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: isSelected }} onPress={onSelect} style={styles.rowTap}>
        <View style={[styles.rowTop, onEdit && styles.besidePencil]}>
          <Words style={styles.name}>{name}</Words>
          {isSelected && <MaterialCommunityIcons name="check" size={24} color={accent} />}
        </View>
        <Preview colors={colors} />
      </Tappable>
      {onEdit && <View style={styles.pencil}><IconButton icon="pencil" label={text.edit(name)} color={accent} onPress={onEdit} /></View>}
    </View>
  );
}

// The colours of good, caution and over limit: ready-made themes and the pilot's own.
export function ResultColorsCard() {
  const { saved, update } = useSavedData();
  const [open, setOpen] = useState<'list' | 'new' | OwnColors | null>(null);
  const inUse = themeInUse(saved);
  const levelColors = useLevelColors();
  const current: ResultColors = { green: levelColors.green.back, yellow: levelColors.yellow.back, red: levelColors.red.back };
  const themes = [
    ...readyNames.map((id) => ({ id: id as string, name: text.names[id], colors: readyColors[id], own: null })),
    ...saved.ownColors.map((own) => ({ ...own, own })),
  ];

  // Colourblind is the same thing as the switch in Accessibility, so both always agree.
  const select = (id: string) => update((data) => {
    const colourblind = id === 'colourblind';
    return { ...data, resultColors: colourblind ? data.resultColors : id, accessibility: { ...data.accessibility, colourblind } };
  });
  const save = (own: OwnColors) => {
    update((data) => ({
      ...data,
      ownColors: data.ownColors.some(({ id }) => id === own.id) ? data.ownColors.map((other) => (other.id === own.id ? own : other)) : [...data.ownColors, own],
    }));
    select(own.id);
    setOpen('list');
  };
  const remove = (id: string) => {
    update((data) => ({ ...data, ownColors: data.ownColors.filter((own) => own.id !== id), resultColors: data.resultColors === id ? 'standard' : data.resultColors }));
    setOpen('list');
  };

  return (
    <Card testID="result-colors-card" bar={{ title: text.title, icon: 'palette-outline' }}>
      <Words>{themes.find(({ id }) => id === inUse)?.name}</Words>
      <Preview colors={current} />
      <Words kind="muted">{text.help}</Words>
      <Button kind="plain" label={text.change} onPress={() => setOpen('list')} />
      {open === 'list' && (
        <Sheet title={text.title} onClose={() => setOpen(null)}>
          {themes.map(({ id, name, colors, own }) => (
            <ThemeRow
              key={id} name={name} colors={colors} isSelected={id === inUse} onSelect={() => select(id)}
              onEdit={own ? () => setOpen(own) : undefined}
            />
          ))}
          <Button kind="plain" icon="plus" label={text.make} onPress={() => setOpen('new')} />
        </Sheet>
      )}
      {open !== null && open !== 'list' && (
        <ColorEditor
          own={open === 'new' ? null : open} startColors={open === 'new' ? current : open.colors}
          onSave={save} onRemove={remove} onClose={() => setOpen('list')}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', gap: SPACE / 2 },
  chip: { flex: 1, borderRadius: 8, overflow: 'hidden', paddingHorizontal: 4, paddingVertical: 6, textAlign: 'center', ...TEXT.note, fontWeight: '600' },
  row: { borderRadius: 14, borderWidth: 2 },
  rowTap: { padding: SPACE - 2, gap: SPACE / 2 },
  rowTop: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  besidePencil: { paddingRight: 40 },
  name: { flex: 1, fontWeight: '600' },
  pencil: { position: 'absolute', top: 1, right: 4 },
});
