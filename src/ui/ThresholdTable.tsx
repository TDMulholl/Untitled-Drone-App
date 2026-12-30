import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { limitKeys, type LimitKey } from '../core/limits';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { describeOrigin } from './explain';
import { IconButton } from './IconButton';
import { Button, SPACE, Toggle, Words } from './kit';
import { limitParts } from './limitFields';
import { LimitEditor, limitVersion } from './LimitRow';
import { TEXT } from './textSizes';
import { useColors } from './theme';

const text = strings.settings;

interface RowProps {
  name: string;
  note?: string; // under the name
  values: string[];
  pencil?: ReactNode;
  toggle?: ReactNode;
  isHeading?: boolean;
}

function Row({ name, note, values, pencil, toggle, isHeading = false }: RowProps) {
  const { text: textColor } = useColors();
  return (
    <View style={[styles.row, !isHeading && styles.limitRow]}>
      <View style={styles.name}>
        <Words testID="cell" kind="muted" style={[styles.words, !isHeading && { color: textColor }]}>{name}</Words>
        {note !== undefined && <Words kind="muted" style={styles.note}>{note}</Words>}
      </View>
      {values.map((value, index) => (
        <Words
          key={index} testID="cell" kind="muted"
          style={[styles.words, styles.value, index === values.length - 1 && styles.lastValue, isHeading ? styles.note : { color: textColor, fontWeight: '700' }]}
        >
          {value}
        </Words>
      ))}
      <View style={styles.pencil}>{pencil}</View>
      <View style={styles.toggle}>{toggle}</View>
    </View>
  );
}

function LimitRow({ limitKey }: { limitKey: LimitKey }) {
  const { accent } = useColors();
  const { units } = useSavedData().saved;
  const { settings, limits, setEdit, setLimitOn } = useSettings();
  const limit = limits[limitKey];
  const version = limitVersion(limit, units);
  // The limit and units it was opened with. Any change of those closes it.
  const [openVersion, setOpenVersion] = useState<string | null>(null);
  const isOn = !settings.limitsOff.includes(limitKey);
  const isOpen = isOn && openVersion === version;
  const isEdited = limit.origin === 'edited';
  const name = text.names[limitKey];
  const origin = describeOrigin(limitKey, settings, units);
  const [yellow, red] = limitParts(limitKey, limit, units);
  return (
    <>
      <Row
        name={name} note={isOn && isEdited && !isOpen ? text.fromEdit : undefined} values={isOn ? [yellow, red ?? text.thresholds.none] : [text.thresholds.off]}
        pencil={isOn && (
          <IconButton icon={isOpen ? 'close' : 'pencil'} label={isOpen ? strings.cancel : text.edit(name)} color={accent} onPress={() => setOpenVersion(isOpen ? null : version)} />
        )}
        toggle={<Toggle label={text.useLimit(name)} value={isOn} onChange={(value) => setLimitOn(limitKey, value)} />}
      />
      {isOpen && (
        <View style={styles.editor}>
          {origin !== null && <Words testID="origin" kind="muted">{origin}</Words>}
          <LimitEditor
            limitKey={limitKey} limit={limit} units={units}
            onSave={(values) => {
              setEdit(limitKey, values);
              setOpenVersion(null);
            }}
          />
          {isEdited && <Button isSmall kind="plain" label={text.resetShort} spokenLabel={text.reset(name)} onPress={() => setEdit(limitKey, null)} />}
        </View>
      )}
    </>
  );
}

// Every limit in use, with the ways to change it or turn it off.
export function ThresholdTable() {
  const line = { borderTopWidth: 1, borderColor: useColors().border };
  const { settings: { severeOn }, change } = useSettings();
  return (
    <View>
      <Words kind="muted">{text.limitsHelp}</Words>
      <Row isHeading name="" values={[text.thresholds.caution, text.thresholds.limit]} />
      {limitKeys.map((key) => <View key={key} testID={`threshold-${key}`} style={line}><LimitRow limitKey={key} /></View>)}
      <View testID="threshold-severe" style={line}>
        <Row
          name={text.severe} values={[severeOn ? text.thresholds.always : text.thresholds.off]}
          toggle={<Toggle label={text.severe} detail={text.severeHelp} value={severeOn} onChange={(value) => change({ severeOn: value })} />}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  limitRow: { minHeight: 40 },
  name: { flex: 1 },
  words: { lineHeight: TEXT.note.lineHeight },
  note: TEXT.small,
  value: { minWidth: 42, textAlign: 'right' },
  lastValue: { minWidth: 62, marginLeft: 4 },
  pencil: { width: 38, alignItems: 'center' },
  toggle: { width: 48, alignItems: 'flex-end' },
  editor: { gap: SPACE / 2, paddingBottom: SPACE },
});
