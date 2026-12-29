import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import type { DroneSpec } from '../../core/limits';
import { parseRain } from '../../core/units';
import { droneSchema } from '../../data/backup';
import { customDrone } from '../../data/droneList';
import { useSavedData } from '../../data/SavedDataProvider';
import { useDroneList } from '../../data/useDroneList';
import { strings } from '../../strings/en';
import { Button, Field, Page, Words } from '../../ui/kit';
import { temperatureField, windField } from '../../ui/limitFields';

const text = strings.dronePicker;

const review = (drone: DroneSpec) => router.push({ pathname: '/drone/review', params: { drone: JSON.stringify(drone) } });

function CustomDroneForm({ kind }: { kind: 'other' | 'homemade' }) {
  const { saved } = useSavedData();
  const wind = windField(saved.units);
  const temperature = temperatureField(saved.units);
  const start = customDrone(kind);
  const [name, setName] = useState('');
  const [maxWind, setMaxWind] = useState(wind.show(start.maxWindMs));
  const [minTemp, setMinTemp] = useState(temperature.show(start.minTempC));
  const [maxTemp, setMaxTemp] = useState(temperature.show(start.maxTempC));
  const [speed, setSpeed] = useState(wind.show(start.normalSpeedMs));
  const [flightTime, setFlightTime] = useState(String(start.flightTimeMin));
  const [isRefused, setIsRefused] = useState(false);

  const next = () => {
    const speedMs = wind.read(speed);
    const drone = droneSchema.safeParse({
      ...start,
      model: name.trim() || (kind === 'homemade' ? text.homemade : text.other),
      maxWindMs: wind.read(maxWind), minTempC: temperature.read(minTemp), maxTempC: temperature.read(maxTemp),
      normalSpeedMs: speedMs, sportSpeedMs: speedMs, flightTimeMin: parseRain(flightTime, 'mm'),
    });
    const isSensible = drone.success && drone.data.minTempC < drone.data.maxTempC;
    setIsRefused(!isSensible);
    if (isSensible) review(drone.data);
  };

  return (
    <Page>
      <Stack.Screen options={{ title: text.customTitle }} />
      <Field label={text.name} value={name} onChangeText={setName} />
      <Field isNumber label={text.maxWind(wind.unit)} value={maxWind} onChangeText={setMaxWind} />
      <Field isNumber label={text.minTemp(temperature.unit)} value={minTemp} onChangeText={setMinTemp} />
      <Field isNumber label={text.maxTemp(temperature.unit)} value={maxTemp} onChangeText={setMaxTemp} />
      <Field isNumber label={text.speed(wind.unit)} value={speed} onChangeText={setSpeed} />
      <Field isNumber label={text.flightTime} value={flightTime} onChangeText={setFlightTime} />
      {isRefused && <Words kind="warning">{text.badNumbers}</Words>}
      <Button label={text.next} onPress={next} />
    </Page>
  );
}

export default function ModelScreen() {
  const { make, kind } = useLocalSearchParams<{ make?: string; kind?: string }>();
  const { ready } = useSavedData();
  const list = useDroneList();
  if (kind === 'other' || kind === 'homemade') return ready ? <CustomDroneForm kind={kind} /> : null;
  return (
    <Page>
      <Stack.Screen options={{ title: text.modelTitle }} />
      <Words kind="title">{make}</Words>
      {list?.drones.filter((drone) => drone.make === make).map((drone) => (
        <Button key={drone.id} kind="plain" label={drone.model} onPress={() => review(drone)} />
      ))}
    </Page>
  );
}
