import { Stack } from 'expo-router';

import licences from '../data/licences.json';
import { strings } from '../strings/en';
import { Card, Page, Words } from '../ui/kit';

export default function LicencesScreen() {
  return (
    <Page>
      <Stack.Screen options={{ title: strings.about.licences }} />
      {licences.map(({ packages, text }) => (
        <Card key={packages[0]}>
          <Words kind="heading">{packages.join(', ')}</Words>
          <Words kind="muted">{text}</Words>
        </Card>
      ))}
    </Page>
  );
}
