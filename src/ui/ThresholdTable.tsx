import { StyleSheet, View } from 'react-native';

import { limitKeys } from '../core/limits';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { formatMeasure } from './describe';
import { Words } from './kit';
import { useColors } from './theme';

const text = strings.settings;

function Row({ id, name, values, isHeading = false }: { id: string; name: string; values: string[]; isHeading?: boolean }) {
  const colors = useColors();
  return (
    <View testID={id} accessible style={[styles.row, !isHeading && { borderTopWidth: 1, borderColor: colors.border }]}>
      <Words kind="muted" style={[styles.name, !isHeading && { color: colors.text }]}>{name}</Words>
      {values.map((value, index) => (
        <Words key={index} kind="muted" style={[styles.value, !isHeading && { color: colors.text, fontWeight: '700' }]}>{value}</Words>
      ))}
    </View>
  );
}

// Every limit in use, at a glance.
export function ThresholdTable() {
  const { units } = useSavedData().saved;
  const { settings, limits } = useSettings();
  return (
    <View>
      <Row isHeading id="thresholds" name="" values={[text.thresholds.caution, text.thresholds.limit]} />
      {limitKeys.map((key) => {
        const { yellow, red } = limits[key];
        const values = settings.limitsOff.includes(key) ? [text.thresholds.off]
          : [formatMeasure(key, yellow, units), red === null ? text.thresholds.none : formatMeasure(key, red, units)];
        return <Row key={key} id={`threshold-${key}`} name={text.names[key]} values={values} />;
      })}
      <Row id="threshold-severe" name={text.severe} values={settings.severeOn ? [text.thresholds.none, text.thresholds.always] : [text.thresholds.off]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 3, gap: 6 },
  name: { flex: 1 },
  value: { minWidth: 76, textAlign: 'right' },
});
