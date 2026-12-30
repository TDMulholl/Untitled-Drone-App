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
function draw(states: WidgetStates, colorScheme: 'light' | 'dark' = 'light'): string {
  const engine = globalThis as unknown as Record<string, (...values: unknown[]) => unknown>;
  engine.__expoWidgetLayout = (0, eval)(`(${statusLayout as unknown as string})`);
  return JSON.stringify(engine.__expoWidgetRender(states, { colorScheme }));
}

const state = { status: 'green' as const, back: '#1B7F3B', text: '#FFFFFF', title: 'Good conditions', reason: 'All fine', nextWindow: 'Good until 3', age: 'Updated 1' };
const expired = { ...state, status: 'none' as const, back: '#5B6570', title: 'Open to update', reason: '', nextWindow: '', age: '' };

test('the widget draws the state for this moment', () => {
  const drawing = draw({ place: 'Ottawa', url: 'droneweather:///', hours: [{ ...state, until: Date.now() + 60_000 }], after: expired });
  for (const words of ['Ottawa', 'Good conditions', 'All fine', 'Good until 3', 'Updated 1', '#1B7F3B', 'droneweather:///']) {
    expect(drawing).toContain(words);
  }
});

test('the widget turns grey by itself when its data runs out', () => {
  const drawing = draw({ place: 'Ottawa', url: 'droneweather:///', hours: [{ ...state, until: Date.now() - 1 }], after: expired });
  expect(drawing).toContain('Open to update');
  expect(drawing).not.toContain('Good conditions');
});
