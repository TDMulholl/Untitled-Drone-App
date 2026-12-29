import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { DirectionResult, ReturnTrip } from '../core/returnTrip';
import { formatDistance, type UnitSettings } from '../core/units';
import type { Level } from '../core/types';
import { strings } from '../strings/en';
import { describeReturnTrip, directionName } from './describe';
import { Button, Card, LevelBadge, Words } from './kit';
import { useColors } from './theme';

interface ReturnTripCardProps {
  hasDrone: boolean;
  trip: ReturnTrip | null;
  windFromDeg: number | null;
  distanceM: number;
  units: UnitSettings;
  onPickDrone: () => void;
}

const text = strings.returnTrip;
const levels: Record<DirectionResult['status'], Level> = { ok: 'green', slow: 'yellow', no: 'red' };

// The order of a compass on a three by three grid. The middle shows the wind.
const GRID = [315, 0, 45, 270, null, 90, 225, 180, 135];

function Compass({ trip, windFromDeg, units }: { trip: ReturnTrip; windFromDeg: number | null; units: UnitSettings }) {
  const colors = useColors();
  return (
    <View style={styles.grid}>
      {GRID.map((bearing) => {
        const direction = trip.directions.find(({ bearingDeg }) => bearingDeg === bearing);
        if (bearing === null || !direction) {
          return (
            <View key="wind" style={styles.cell}>
              {windFromDeg !== null && <Words kind="muted" style={styles.centred}>{text.windFrom(directionName(windFromDeg))}</Words>}
            </View>
          );
        }
        return (
          <View key={bearing} accessible style={[styles.cell, styles.bordered, { borderColor: colors.border }]}>
            <Words kind="heading">{text.shortDirections[bearing / 45]}</Words>
            <LevelBadge level={levels[direction.status]} label={text[direction.status]} />
            {direction.longestDistanceM > 0 && (
              <Words kind="muted" style={styles.centred}>{text.farthest(formatDistance(direction.longestDistanceM, units.distance))}</Words>
            )}
          </View>
        );
      })}
    </View>
  );
}

export function ReturnTripCard({ hasDrone, trip, windFromDeg, distanceM, units, onPickDrone }: ReturnTripCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  if (!hasDrone) {
    return (
      <Card>
        <Words kind="heading">{text.title}</Words>
        <Button label={text.noDrone} onPress={onPickDrone} />
      </Card>
    );
  }
  return (
    <Card>
      <Words kind="heading">{text.title}</Words>
      {trip ? (
        <>
          <LevelBadge level={levels[trip.worst.status]} label={text[trip.worst.status]} />
          <Words>{describeReturnTrip(trip, distanceM, units)}</Words>
          <Button kind="plain" label={isOpen ? text.hideAll : text.showAll} onPress={() => setIsOpen(!isOpen)} />
          {isOpen && <Compass trip={trip} windFromDeg={windFromDeg} units={units} />}
        </>
      ) : <Words>{text.noData}</Words>}
      {text.safety.map((line) => <Words key={line} kind="muted">{line}</Words>)}
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '33.33%', minHeight: 92, alignItems: 'center', justifyContent: 'center', padding: 4, gap: 4 },
  bordered: { borderWidth: StyleSheet.hairlineWidth },
  centred: { textAlign: 'center' },
});
