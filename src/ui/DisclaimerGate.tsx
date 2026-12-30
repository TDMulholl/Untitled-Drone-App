import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { ColourblindSwitch } from './ColourblindSwitch';
import { Button, Card, Page, SPACE, Words } from './kit';
import { LevelBadge } from './LevelBadge';
import { useColors } from './theme';

export const DisclaimerLines = () => strings.disclaimer.lines.map((line) => <Words key={line}>{line}</Words>);

// Shows the disclaimer until it has been accepted once, with the colours the app uses.
export function DisclaimerGate({ children }: { children: ReactNode }) {
  const { saved, ready, update } = useSavedData();
  const { page } = useColors();
  if (!ready) return null;
  if (saved.disclaimerAcceptedAt !== null) return children;
  const accept = () => update((current) => ({ ...current, disclaimerAcceptedAt: new Date().toISOString() }));
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: page }}>
      <Page>
        <Words kind="title">{strings.disclaimer.title}</Words>
        <DisclaimerLines />
        <Card>
          <Words kind="heading">{strings.disclaimer.colours}</Words>
          <View style={{ flexDirection: 'row', gap: SPACE / 2 }}>
            {(['green', 'yellow', 'red'] as const).map((level) => <LevelBadge key={level} level={level} />)}
          </View>
          <ColourblindSwitch />
        </Card>
        <Button label={strings.disclaimer.accept} onPress={accept} />
      </Page>
    </SafeAreaView>
  );
}
