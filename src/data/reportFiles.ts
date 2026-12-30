import { errorCodes, isErrorWithCode, saveDocuments } from '@react-native-documents/picker';
import { Directory, File, Paths } from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';

// Letter paper, in points.
const PAGE = { width: 612, height: 792 };
// Reports get a folder of their own. The printing part of Android leaves its files in the other one.
const FOLDER = 'reports';
const folders = () => [FOLDER, 'Print'].map((name) => new Directory(Paths.cache, name));

// Deletes the reports that were shared before, so the app keeps no copies. A failure only leaves a file in the cache.
export function clearReports(): void {
  try {
    for (const folder of folders()) if (folder.exists) folder.delete();
  } catch {
    // The phone clears its cache itself when it needs the room.
  }
}

// Turns a page into a PDF with its own name. A report before it is deleted here and not after sharing, because the
// other app may still be reading it.
async function makePdf(html: string, fileName: string): Promise<File> {
  clearReports();
  // Text on the page keeps its size when the phone uses large text, so it stays one page.
  const { uri } = await printToFileAsync({ html, ...PAGE, textZoom: 100 });
  const folder = new Directory(Paths.cache, FOLDER);
  folder.create({ idempotent: true, intermediates: true });
  const file = new File(folder, fileName);
  await new File(uri).move(file);
  return file;
}

export async function shareReport(html: string, fileName: string, title: string): Promise<void> {
  const file = await makePdf(html, fileName);
  await shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
}

// Opens Android's own save screen, where the pilot picks the folder. False means the pilot went back without saving.
export async function saveReport(html: string, fileName: string): Promise<boolean> {
  const file = await makePdf(html, fileName);
  try {
    const [{ error }] = await saveDocuments({ sourceUris: [file.uri], mimeType: 'application/pdf', fileName, copy: true });
    if (error !== null) throw new Error(error);
    return true;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) return false;
    throw error;
  } finally {
    clearReports();
  }
}
