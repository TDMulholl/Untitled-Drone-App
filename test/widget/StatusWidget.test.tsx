import { quietLayout } from '../../src/widget/QuietWidget';
import { statusLayout } from '../../src/widget/StatusWidget';
import type { WidgetStates } from '../../src/widget/widgetData';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('expo', () => jest.requireActual('expo-widgets/bundle/expo-stub'));
jest.mock('expo-widgets', () => ({ createWidget: jest.fn() }));

beforeAll(() => {
  // Loads the widget engine's own code, which leaves its components in the global scope.
  jest.requireActual('expo-widgets/bundle/index');
  Object.assign(globalThis, jest.requireActual('expo-widgets/bundle/ui-globals.android'));
});

// The build turns the layout into text, which the widget's own small JavaScript engine runs.
// This runs that text the same way.
function draw(states: WidgetStates, colorScheme: 'light' | 'dark' = 'light', layout: unknown = statusLayout): string {
  const engine = globalThis as unknown as Record<string, (...values: unknown[]) => unknown>;
  engine.__expoWidgetLayout = (0, eval)(`(${layout as string})`);
  return JSON.stringify(engine.__expoWidgetRender(states, { colorScheme }));
}

const state = {
  status: 'green' as const, back: '#1B7F3B', text: '#FFFFFF', edge: '#1B7F3C', darkEdge: '#22A14B', title: 'Good conditions',
  nextWindow: 'Next flight window: 3', shortNext: 'Next: 3', age: 'Updated 1',
};
const expired = { ...state, status: 'none' as const, back: '#5B6570', title: 'Open to update', nextWindow: '', shortNext: '', age: '' };
const now = (): WidgetStates => ({ place: 'Ottawa', url: 'droneweather:///', hours: [{ ...state, until: Date.now() + 60_000 }], after: expired });
const past = (): WidgetStates => ({ ...now(), hours: [{ ...state, until: Date.now() - 1 }] });

test('the widget draws the state for this moment', () => {
  const drawing = draw(now());
  for (const words of ['Ottawa', 'Good conditions', 'Next flight window: 3', 'Updated 1', '#1B7F3B', 'droneweather:///', 'widget_pin']) {
    expect(drawing).toContain(words);
  }
});

test('the understated widget has the colour only on its edge, in light and dark', () => {
  const light = draw(now(), 'light', quietLayout);
  for (const words of ['Ottawa', 'Good conditions', 'Next: 3', 'Updated 1', '#1B7F3C', '#FFFFFF', 'droneweather:///']) expect(light).toContain(words);
  expect(light).not.toContain('#1B7F3B');
  const dark = draw(now(), 'dark', quietLayout);
  expect(dark).toContain('#22A14B');
  expect(dark).toContain('#1B232B');
  expect(dark).not.toContain('#1B7F3C');
});

test.each([['bright', statusLayout], ['understated', quietLayout]])('the %s widget turns grey by itself when its data runs out', (_name, layout) => {
  const drawing = draw(past(), 'light', layout);
  expect(drawing).toContain('Open to update');
  expect(drawing).not.toContain('Good conditions');
});
