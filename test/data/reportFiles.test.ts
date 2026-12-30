import { saveDocuments } from '@react-native-documents/picker';
import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';

import { clearReports, saveReport, shareReport } from '../../src/data/reportFiles';

const mockFiles = new Set<string>();
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
jest.mock('@react-native-documents/picker', () => ({
  saveDocuments: jest.fn(), errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' }, isErrorWithCode: (error: object) => 'code' in error,
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  Directory: class {
    uri: string;
    constructor(...parts: string[]) { this.uri = parts.join('/'); }
    get exists() { return [...mockFiles].some((file) => file.startsWith(`${this.uri}/`)); }
    create() {}
    delete() { for (const file of mockFiles) if (file.startsWith(`${this.uri}/`)) mockFiles.delete(file); }
  },
  File: class {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) { this.uri = parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/'); }
    async move(target: { uri: string }) { mockFiles.delete(this.uri); mockFiles.add(target.uri); }
  },
}));

beforeEach(() => {
  mockFiles.clear();
  (printToFileAsync as jest.Mock).mockImplementation(async () => {
    mockFiles.add('cache/Print/1.pdf');
    return { uri: 'cache/Print/1.pdf' };
  });
});

test('a report is shared under its own name, and only the newest one is kept', async () => {
  mockFiles.add('cache/other.json');
  await shareReport('<p>1</p>', 'first.pdf', 'Share report');
  expect(shareAsync).toHaveBeenLastCalledWith('cache/reports/first.pdf', expect.objectContaining({ mimeType: 'application/pdf' }));
  await shareReport('<p>2</p>', 'second.pdf', 'Share report');
  expect([...mockFiles]).toEqual(['cache/other.json', 'cache/reports/second.pdf']);
  clearReports();
  expect([...mockFiles]).toEqual(['cache/other.json']);
});

test('text on the page does not follow the text size of the phone', async () => {
  await shareReport('<p>1</p>', 'first.pdf', 'Share report');
  expect(printToFileAsync).toHaveBeenLastCalledWith({ html: '<p>1</p>', width: 612, height: 792, textZoom: 100 });
});

test('a report is saved where the pilot chooses, with its name filled in, and the app keeps no copy', async () => {
  (saveDocuments as jest.Mock).mockResolvedValue([{ uri: 'content://1', name: 'first.pdf', error: null }]);
  expect(await saveReport('<p>1</p>', 'first.pdf')).toBe(true);
  expect(saveDocuments).toHaveBeenLastCalledWith({ sourceUris: ['cache/reports/first.pdf'], mimeType: 'application/pdf', fileName: 'first.pdf', copy: true });
  expect([...mockFiles]).toEqual([]);
});

test('going back from the save screen is not a failure, but a file that could not be written is', async () => {
  (saveDocuments as jest.Mock).mockRejectedValue(Object.assign(new Error('Canceled'), { code: 'OPERATION_CANCELED' }));
  expect(await saveReport('<p>1</p>', 'first.pdf')).toBe(false);
  (saveDocuments as jest.Mock).mockResolvedValue([{ uri: 'content://1', name: null, error: 'No space left' }]);
  await expect(saveReport('<p>1</p>', 'first.pdf')).rejects.toThrow('No space left');
});
