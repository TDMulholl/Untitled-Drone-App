import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text } from 'react-native';

import { localTime } from '../core/localTime';
import type { WeatherAlert } from '../data/alerts';
import { strings } from '../strings/en';
import { Card, LinkText, SPACE, Words } from './kit';
import { Sheet } from './Sheet';
import { useColors } from './theme';

const text = strings.alerts;
export const LICENCE = 'https://eccc-msc.github.io/open-data/licence/readme_en/';

function AlertCard({ alert, timezone }: { alert: WeatherAlert; timezone: string }) {
  const show = (time: string) => {
    const { weekday, clock } = localTime(time, timezone);
    return `${weekday} ${clock}`;
  };
  const end = alert.ends ?? alert.expires;
  const span = end && (alert.starts ? text.between(show(alert.starts), show(end)) : text.until(show(end)));
  const times = [span, alert.issued && text.issued(show(alert.issued))].filter(Boolean).join(' ');
  const details = [alert.colour && text.colour(alert.colour), alert.impact && text.impact(alert.impact), alert.confidence && text.confidence(alert.confidence)].filter(Boolean).join(' ');
  return (
    <Card>
      <Words kind="heading">{alert.name}</Words>
      {alert.area !== null && <Words kind="muted">{alert.area}</Words>}
      {times !== '' && <Words kind="muted">{times}</Words>}
      {details !== '' && <Words kind="muted">{details}</Words>}
      <Words>{alert.text}</Words>
    </Card>
  );
}

// One line for the official alerts at the place. Nothing shows when there are none.
export function AlertLine({ alerts, timezone }: { alerts: WeatherAlert[]; timezone: string }) {
  const colors = useColors();
  const [isOpen, setIsOpen] = useState(false);
  if (alerts.length === 0) return null;
  const label = `${text.line(alerts[0].name)}${alerts.length > 1 ? text.more(alerts.length - 1) : ''}`;
  return (
    <>
      <Pressable
        testID="alerts" accessibilityRole="button" accessibilityLabel={label} accessibilityHint={text.open} onPress={() => setIsOpen(true)}
        style={({ pressed }) => [styles.line, { borderColor: colors.warning, backgroundColor: colors.card }, pressed && styles.pressed]}
      >
        <MaterialCommunityIcons name="alert-outline" size={18} color={colors.warning} />
        <Text style={[styles.text, { color: colors.warning }]}>{label}</Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.warning} />
      </Pressable>
      {isOpen && (
        <Sheet title={text.title} onClose={() => setIsOpen(false)}>
          {alerts.map((alert) => <AlertCard key={alert.id} alert={alert} timezone={timezone} />)}
          <LinkText label={text.licence} detail={text.source} onPress={() => void Linking.openURL(LICENCE)} />
          <Words kind="muted">{text.note}</Words>
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: SPACE - 4, paddingVertical: 4 },
  text: { flex: 1, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
