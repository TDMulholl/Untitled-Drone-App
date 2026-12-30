import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';

import { clearReports, shareReport } from '../../src/data/reportFiles';

const mockFiles = new Set<string>();
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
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
