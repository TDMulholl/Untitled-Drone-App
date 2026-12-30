import { MAX_NAME_LENGTH } from '../data/backup';
import { useSavedData } from '../data/SavedDataProvider';
import { strings } from '../strings/en';
import { Field } from './kit';

// The name on every shared report, in Settings and in the report popup.
export function ReportName() {
  const { saved, update } = useSavedData();
  return (
    <Field
      label={strings.report.name} value={saved.reportName} maxLength={MAX_NAME_LENGTH}
      onChangeText={(reportName) => update((current) => ({ ...current, reportName }))}
    />
  );
}
