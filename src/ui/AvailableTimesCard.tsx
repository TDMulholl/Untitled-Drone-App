import { Pressable, StyleSheet, Text, View } from 'react-native';

import { hasAvailableTimes, type AvailableTime } from '../core/availableTimes';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { IconButton } from './IconButton';
import { Button, Card, SPACE, Words } from './kit';
import { useColors } from './theme';

const text = strings.settings;
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];
const newTime: AvailableTime = { days: [6, 0], from: 9, to: 17 };

interface HourStepProps {
  name: string;
  hour: number;
  lowest: number;
  highest: number;
  onChange: (hour: number) => void;
}

function HourStep({ name, hour, lowest, highest, onChange }: HourStepProps) {
  const colors = useColors();
  return (
    <View style={styles.step}>
      <Words kind="muted">{name}</Words>
      <IconButton icon="minus-circle" label={text.earlier(name)} color={colors.accent} disabled={hour <= lowest} onPress={() => onChange(hour - 1)} />
      <Words kind="heading" style={styles.clock}>{`${hour}:00`}</Words>
      <IconButton icon="plus-circle" label={text.later(name)} color={colors.accent} disabled={hour >= highest} onPress={() => onChange(hour + 1)} />
    </View>
  );
}

interface TimeEditorProps {
  time: AvailableTime;
  onChange: (changes: Partial<AvailableTime>) => void;
  onRemove: () => void;
}

function TimeEditor({ time, onChange, onRemove }: TimeEditorProps) {
  const colors = useColors();
  const { days, from, to } = time;
  return (
    <View style={[styles.time, { borderColor: colors.line }]}>
      <View style={styles.days}>
        {MONDAY_FIRST.map((day) => {
          const isOn = days.includes(day);
          return (
            <Pressable
              key={day} accessibilityRole="checkbox" accessibilityState={{ checked: isOn }} accessibilityLabel={text.weekdays[day]}
              onPress={() => onChange({ days: isOn ? days.filter((other) => other !== day) : [...days, day] })}
              style={[styles.day, { borderColor: isOn ? colors.accent : colors.controlBorder, backgroundColor: isOn ? colors.accent : colors.control }]}
            >
              <Text maxFontSizeMultiplier={1.2} style={[styles.dayName, { color: isOn ? colors.onAccent : colors.text }]}>{text.weekdays[day]}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.steps}>
        <HourStep name={text.start} hour={from} lowest={0} highest={to - 1} onChange={(hour) => onChange({ from: hour })} />
        <HourStep name={text.end} hour={to} lowest={from + 1} highest={24} onChange={(hour) => onChange({ to: hour })} />
      </View>
      <Button isSmall kind="plain" label={text.removeTimes} onPress={onRemove} />
    </View>
  );
}

// The days and hours a pilot can fly.
export function AvailableTimesCard() {
  const { settings, change } = useSettings();
  const { availableTimes: times, daylightOnly } = settings;
  const save = (availableTimes: AvailableTime[]) => change({ availableTimes });
  return (
    <Card>
      <Words kind="heading">{text.availableTimes}</Words>
      <Words kind="muted">{text.availableTimesHelp}</Words>
      {times.map((time, index) => (
        <TimeEditor
          key={index} time={time} onRemove={() => save(times.filter((_time, other) => other !== index))}
          onChange={(changes) => save(times.map((current, other) => (other === index ? { ...current, ...changes } : current)))}
        />
      ))}
      {daylightOnly && hasAvailableTimes(times) && <Words kind="muted">{text.availableDaylight}</Words>}
      <Button kind="plain" label={text.addTimes} onPress={() => save([...times, newTime])} />
    </Card>
  );
}

const styles = StyleSheet.create({
  time: { gap: SPACE - 2, paddingVertical: SPACE - 2, borderTopWidth: 1 },
  days: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dayName: { fontSize: 13, fontWeight: '600' },
  steps: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  step: { flexDirection: 'row', alignItems: 'center' },
  clock: { minWidth: 50, textAlign: 'center' },
});
