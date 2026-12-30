import { StyleSheet, View } from 'react-native';

import { strings } from '../strings/en';
import { Button, SPACE, Words } from './kit';
import { useColors } from './theme';

export const PICKED_BAR_SPACE = 80; // under the last row, so the bar never hides it

// Opens the marked hour of the Forecast table on Preflight.
export function OpenHourBar({ moment, onOpen }: { moment: string; onOpen: () => void }) {
  const colors = useColors();
  return (
    <View testID="open-hour" style={[styles.bar, { backgroundColor: colors.text }]}>
      <Words style={[styles.moment, { color: colors.page }]}>{moment}</Words>
      <Button isSmall kind="plain" touchSpace={4} label={strings.forecast.openHour} spokenLabel={`${strings.forecast.openHour}, ${moment}`} onPress={onOpen} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: SPACE - 2, right: SPACE - 2, bottom: SPACE - 2, maxWidth: 640, borderRadius: 14,
    flexDirection: 'row', alignItems: 'center', gap: SPACE, paddingLeft: SPACE + 2, paddingRight: SPACE - 4, paddingVertical: SPACE - 4,
  },
  moment: { flex: 1, fontWeight: '700' },
});
