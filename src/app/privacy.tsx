import { Stack } from 'expo-router';

import { strings } from '../strings/en';
import { Page, Words } from '../ui/kit';

export default function PrivacyScreen() {
  return (
    <Page>
      <Stack.Screen options={{ title: strings.privacy.title }} />
      {strings.privacy.sections.flatMap(({ title, lines }) => [
        <Words key={title} kind="heading">{title}</Words>,
        ...lines.map((line) => <Words key={line}>{line}</Words>),
      ])}
    </Page>
  );
}
