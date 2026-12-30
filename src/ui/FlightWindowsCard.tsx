import { StyleSheet, View } from 'react-native';

import { MAX_SHORTEST_MINUTES, MIN_SHORTEST_MINUTES } from '../data/backup';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { Card, Choices, Words } from './kit';
import { Stepper } from './Stepper';

const text = strings.settings;
const STEP_MINUTES = 15;

// What counts as a flight window to offer: by day or at any time, and how long it has to last.
export function FlightWindowsCard() {
  const { settings: { daylightOnly, shortestMinutes }, change } = useSettings();
  const move = (minutes: number) => change({ shortestMinutes: shortestMinutes + minutes });
  return (
    <Card bar={{ title: text.daylight, icon: 'weather-sunset' }}>
      <Choices
        options={[{ value: 'day', label: text.daylightOnly }, { value: 'any', label: text.anyTime }]}
        selected={daylightOnly ? 'day' : 'any'} onSelect={(value) => change({ daylightOnly: value === 'day' })}
      />
      <Stepper
        name={<View style={styles.name}><Words>{text.shortest}</Words></View>}
        value={text.duration(Math.floor(shortestMinutes / 60), shortestMinutes % 60)} valueWidth={94} lessLabel={text.shorter} moreLabel={text.longer}
        isLowest={shortestMinutes <= MIN_SHORTEST_MINUTES} isHighest={shortestMinutes >= MAX_SHORTEST_MINUTES}
        onLess={() => move(-STEP_MINUTES)} onMore={() => move(STEP_MINUTES)}
      />
      <Words kind="muted">{text.shortestHelp}</Words>
    </Card>
  );
}

const styles = StyleSheet.create({ name: { flex: 1 } });
