import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { useState } from 'react';

import { exportData, readImport, type SavedData } from '../data/backup';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Button, Card, Words } from './kit';

const FILE_NAME = 'drone-weather-settings.json';
const text = strings.settings;

export function BackupCard() {
  const { saved, update } = useSavedData();
  const [message, setMessage] = useState<string | null>(null);
  // Data read from a file, waiting for a yes.
  const [waiting, setWaiting] = useState<SavedData | null>(null);

  const share = async () => {
    setMessage(null);
    try {
      const file = new File(Paths.cache, FILE_NAME);
      file.create({ overwrite: true });
      file.write(exportData(saved));
      await shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: text.export });
    } catch {
      setMessage(text.exportFailed);
    }
  };

  const pick = async () => {
    setMessage(null);
    setWaiting(null);
    try {
      const picked = await getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled) return;
      const result = readImport(await new File(picked.assets[0].uri).text());
      if (result.ok) setWaiting(result.data);
      else setMessage(text.importErrors[result.reason]);
    } catch {
      setMessage(text.importErrors.notAFile);
    }
  };

  const replace = (data: SavedData) => {
    // The disclaimer belongs to this phone, not to the file.
    update((current) => ({ ...data, disclaimerAcceptedAt: current.disclaimerAcceptedAt }));
    setWaiting(null);
    setMessage(text.importDone);
  };

  const drone = waiting?.settings.drone;
  return (
    <Card bar={{ title: text.backup, icon: 'content-save-outline' }}>
      <Words kind="muted">{text.backupHelp}</Words>
      <Button kind="plain" label={text.export} onPress={() => void share()} />
      <Button kind="plain" label={text.import} onPress={() => void pick()} />
      {message !== null && <Words kind="warning">{message}</Words>}
      {waiting && (
        <>
          <Words kind="heading">{text.importTitle}</Words>
          <Words>{text.importSummary(waiting.places.length, drone ? `${drone.make} ${drone.model}`.trim() : text.importNoDrone)}</Words>
          <Words>{text.importWarning}</Words>
          <Button label={text.replace} onPress={() => replace(waiting)} />
          <Button kind="plain" label={strings.cancel} onPress={() => setWaiting(null)} />
        </>
      )}
    </Card>
  );
}
