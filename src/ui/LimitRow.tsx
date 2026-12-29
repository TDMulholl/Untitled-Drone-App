import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { LimitKey, LimitValues } from '../core/limits';
import type { UnitSettings } from '../core/units';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { describeOrigin } from './explain';
import { IconButton } from './IconButton';
import { Button, Card, Field, SPACE, Toggle, Words } from './kit';
import { describeLimit, isInOrder, limitField } from './limitFields';
import { useColors } from './theme';

const text = strings.settings;

interface LimitRowProps {
  limitKey: LimitKey;
  isInPopup?: boolean; // shows the fields at once
}

interface LimitEditorProps {
  limitKey: LimitKey;
  limit: LimitValues;
  units: UnitSettings;
  onSave: (values: LimitValues) => void;
}

function LimitEditor({ limitKey, limit, units, onSave }: LimitEditorProps) {
  const field = limitField(limitKey, units);
  const [yellowText, setYellowText] = useState(field.show(limit.yellow));
  const [redText, setRedText] = useState(limit.red === null ? '' : field.show(limit.red));
  const [problem, setProblem] = useState<string | null>(null);

  const save = () => {
    const yellow = field.read(yellowText);
    const red = limit.red === null ? null : field.read(redText);
    if (yellow === null || (limit.red !== null && red === null)) setProblem(text.badNumbers);
    else if (!isInOrder(limitKey, { yellow, red })) setProblem(text.badOrder);
    else onSave({ yellow, red });
  };

  return (
    <>
      <View style={styles.fields}>
        <View style={styles.grow}><Field isNumber label={text.yellowField(field.unit)} value={yellowText} onChangeText={setYellowText} /></View>
        {limit.red !== null && (
          <View style={styles.grow}><Field isNumber label={text.redField(field.unit)} value={redText} onChangeText={setRedText} /></View>
        )}
      </View>
      {problem !== null && <Words kind="warning">{problem}</Words>}
      <Button isSmall label={text.save} onPress={save} />
    </>
  );
}

// One limit on two or three short lines: the name, its numbers, and what changed them.
export function LimitRow({ limitKey, isInPopup = false }: LimitRowProps) {
  const colors = useColors();
  const { units } = useSavedData().saved;
  const { settings, limits, setEdit, setLimitOn } = useSettings();
  const [isOpen, setIsOpen] = useState(isInPopup);
  const limit = limits[limitKey];
  const isOn = !settings.limitsOff.includes(limitKey);
  const name = text.names[limitKey];
  const origin = describeOrigin(limitKey, settings, units);
  return (
    <View testID={`limit-${limitKey}`} style={styles.limit}>
      <View style={styles.top}>
        <View style={styles.grow}>
          <Words kind="heading" style={styles.name}>{name}</Words>
          <Words kind="muted" style={{ color: colors.text }}>{isOn ? describeLimit(limitKey, limit, units) : text.limitOff}</Words>
        </View>
        {isOn && limit.origin === 'edited' && (
          <IconButton icon="restore" label={text.reset(name)} color={colors.accent} onPress={() => setEdit(limitKey, null)} />
        )}
        {isOn && !isInPopup && (
          <IconButton icon={isOpen ? 'close' : 'pencil'} label={isOpen ? strings.cancel : text.edit(name)} color={colors.accent} onPress={() => setIsOpen(!isOpen)} />
        )}
        <Toggle label={text.useLimit(name)} value={isOn} onChange={(value) => setLimitOn(limitKey, value)} />
      </View>
      {isOn && origin !== null && <Words testID="origin" kind="muted" style={styles.origin}>{origin}</Words>}
      {isOn && isOpen && (
        <LimitEditor
          // A new limit or unit starts the fields again, so a typed number never changes its meaning.
          key={`${limit.yellow} ${limit.red} ${Object.values(units).join(' ')}`} limitKey={limitKey} limit={limit} units={units}
          onSave={(values) => {
            setEdit(limitKey, values);
            setIsOpen(isInPopup);
          }}
        />
      )}
    </View>
  );
}

// Several limits in one card, with a line between them.
export function LimitList({ limitKeys, isInPopup, children }: { limitKeys: LimitKey[]; isInPopup?: boolean; children?: ReactNode }) {
  const colors = useColors();
  const { units } = useSavedData().saved;
  const line = { borderTopWidth: 1, borderColor: colors.border };
  return (
    <Card style={styles.list}>
      {limitKeys.map((key, index) => (
        // A new unit closes an open limit, so a typed number never changes its meaning.
        <View key={isInPopup ? key : `${key} ${Object.values(units).join(' ')}`} style={index > 0 && line}><LimitRow limitKey={key} isInPopup={isInPopup} /></View>
      ))}
      {children !== undefined && <View style={line}>{children}</View>}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 2, gap: 0 },
  limit: { paddingVertical: SPACE / 2, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  grow: { flex: 1 },
  name: { fontSize: 16 },
  origin: { fontSize: 13, lineHeight: 17 },
  fields: { flexDirection: 'row', gap: SPACE },
});
