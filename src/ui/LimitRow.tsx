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
import { TEXT } from './textSizes';
import { useColors } from './theme';

const text = strings.settings;

interface LimitEditorProps {
  limitKey: LimitKey;
  limit: LimitValues;
  units: UnitSettings;
  onSave: (values: LimitValues) => void;
}

// A new limit or unit starts the fields again, so a typed number never changes its meaning.
export const limitVersion = ({ yellow, red }: LimitValues, units: UnitSettings) => `${yellow} ${red} ${Object.values(units).join(' ')}`;

// The two numbers of a limit, to be typed.
export function LimitEditor({ limitKey, limit, units, onSave }: LimitEditorProps) {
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

// One limit with its numbers, what changed them, and the fields to change them.
export function LimitRow({ limitKey }: { limitKey: LimitKey }) {
  const colors = useColors();
  const { units } = useSavedData().saved;
  const { settings, limits, setEdit, setLimitOn } = useSettings();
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
        <Toggle label={text.useLimit(name)} value={isOn} onChange={(value) => setLimitOn(limitKey, value)} />
      </View>
      {isOn && origin !== null && <Words testID="origin" kind="muted" style={styles.origin}>{origin}</Words>}
      {isOn && (
        <LimitEditor key={limitVersion(limit, units)} limitKey={limitKey} limit={limit} units={units} onSave={(values) => setEdit(limitKey, values)} />
      )}
    </View>
  );
}

// Several limits in one card, with a line between them.
export function LimitList({ limitKeys, children }: { limitKeys: LimitKey[]; children?: ReactNode }) {
  const line = { borderTopWidth: 1, borderColor: useColors().border };
  return (
    <Card style={styles.list}>
      {limitKeys.map((key, index) => <View key={key} style={index > 0 && line}><LimitRow limitKey={key} /></View>)}
      {children !== undefined && <View style={line}>{children}</View>}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 2, gap: 0 },
  limit: { paddingVertical: SPACE / 2, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  grow: { flex: 1 },
  name: TEXT.body,
  origin: TEXT.small,
  fields: { flexDirection: 'row', gap: SPACE },
});
