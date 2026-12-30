import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

// Every screen and component. The widget is left out, because Android draws it apart from the app.
const files = ['src/ui', 'src/app'].flatMap((folder) => (readdirSync(folder, { recursive: true }) as string[])
  .filter((name) => name.endsWith('.tsx')).map((name) => join(folder, name)));
const filesWith = (pattern: RegExp) => files.filter((file) => pattern.test(readFileSync(file, 'utf8')));

test('only Tappable and the space outside a popup use Pressable directly', () => {
  expect(filesWith(/<Pressable/).sort()).toEqual(['src/ui/Sheet.tsx', 'src/ui/Tappable.tsx']);
});

test('text sizes come from the shared list', () => {
  expect(filesWith(/(fontSize|lineHeight): \d/)).toEqual([]);
});

test('screen sizes are defined in one place', () => {
  expect(filesWith(/const (NARROW|TIGHT|SHORT|TALL|ONE_LINE)_(WIDTH|HEIGHT|SCREEN) = \d/)).toEqual([]);
});
