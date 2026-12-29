import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, SPACE, Words } from './kit';
import { useColors } from './theme';

// Says when the phone could not read or save the pilot's settings.
export function StorageNotice({ children }: { children: ReactNode }) {
  const { problem, reload } = useSavedData();
  const { page } = useColors();
  const message = { backgroundColor: page, padding: SPACE, gap: SPACE };
  if (problem === 'load') {
    return (
      <SafeAreaView style={[message, { flex: 1 }]}>
        <Words kind="warning">{strings.storage.loadFailed}</Words>
        <Button label={strings.retry} onPress={reload} />
      </SafeAreaView>
    );
  }
  return (
    <>
      {problem === 'save' && <SafeAreaView edges={['top']} style={message}><Words kind="warning">{strings.storage.saveFailed}</Words></SafeAreaView>}
      {children}
    </>
  );
}
