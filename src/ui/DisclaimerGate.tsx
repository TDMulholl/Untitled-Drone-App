import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, Page, Words } from './kit';
import { useColors } from './theme';

export const DisclaimerLines = () => strings.disclaimer.lines.map((line) => <Words key={line}>{line}</Words>);

// Shows the disclaimer until it has been accepted once.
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
        <Button label={strings.disclaimer.accept} onPress={accept} />
      </Page>
    </SafeAreaView>
  );
}
