import { router, Stack } from 'expo-router';
import { useState } from 'react';

import type { DroneSpec } from '../../core/limits';
import { makesInOrder } from '../../data/droneList';
import { useDroneList } from '../../data/useDroneList';
import { strings } from '../../strings/en';
import { Button, Field, Page, Words } from '../../ui/kit';

const text = strings.dronePicker;

export default function MakeScreen() {
  const list = useDroneList();
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const drones = list?.drones ?? [];
  const { common, others } = makesInOrder({ version: 0, drones });

  const isMatch = (name: string) => name.toLowerCase().includes(wanted);
  const matchingMakes = [...common, ...others].filter(isMatch);
  const matchingDrones = wanted === '' ? [] : drones.filter(({ make, model }) => isMatch(`${make} ${model}`) && !isMatch(make));

  const openMake = (make: string) => router.push({ pathname: '/drone/model', params: { make } });
  const openCustom = (kind: string) => router.push({ pathname: '/drone/model', params: { kind } });
  const openDrone = (drone: DroneSpec) => router.push({ pathname: '/drone/review', params: { drone: JSON.stringify(drone) } });
  const makeButton = (make: string) => <Button key={make} kind="plain" label={make} onPress={() => openMake(make)} />;

  return (
    <Page>
      <Stack.Screen options={{ title: text.makeTitle }} />
      <Field label={text.search} value={search} onChangeText={setSearch} />
      {wanted === '' ? (
        <>
          <Words kind="heading">{text.common}</Words>
          {common.map(makeButton)}
          {others.length > 0 && <Words kind="heading">{text.others}</Words>}
          {others.map(makeButton)}
        </>
      ) : (
        <>
          {matchingMakes.map(makeButton)}
          {matchingDrones.map((drone) => (
            <Button key={drone.id} kind="plain" label={`${drone.make} ${drone.model}`} onPress={() => openDrone(drone)} />
          ))}
          {list && matchingMakes.length + matchingDrones.length === 0 && <Words>{text.noMatch}</Words>}
        </>
      )}
      <Button kind="plain" label={text.other} onPress={() => openCustom('other')} />
      <Button kind="plain" label={text.homemade} onPress={() => openCustom('homemade')} />
    </Page>
  );
}
