import { rememberDrone, switchDrone } from '../../src/core/recentDrones';
import { defaultData } from '../../src/data/backup';
import { mini4Pro } from './helpers';

const drone = (model: string) => ({ ...mini4Pro, id: model, model });
const [a, b, c, d, e] = ['A', 'B', 'C', 'D', 'E'].map(drone);
const models = (list: { drone: { model: string } }[]) => list.map((recent) => recent.drone.model);

test('the last three drones are kept, newest first and each one once', () => {
  let recent = rememberDrone([], { drone: null, edits: {} }, a);
  expect(recent).toEqual([]);
  for (const [from, to] of [[a, b], [b, c], [c, d], [d, e]]) recent = rememberDrone(recent, { drone: from, edits: {} }, to);
  expect(models(recent)).toEqual(['D', 'C', 'B']);
  expect(models(rememberDrone(recent, { drone: e, edits: {} }, c))).toEqual(['E', 'D', 'B']);
});

test('new numbers for the same drone do not put it in the list', () => {
  expect(rememberDrone([], { drone: a, edits: {} }, { ...a, maxWindMs: 5 })).toEqual([]);
});

test('each drone keeps its own wind and temperature limits, and the other limits stay', () => {
  const wind = { yellow: 3, red: 4 };
  const kp = { yellow: 5, red: null };
  const start = { ...defaultData, settings: { ...defaultData.settings, drone: a, edits: { wind, kp } }, recentDrones: [{ drone: b, edits: {} }] };
  const onB = switchDrone(start, start.recentDrones[0]);
  expect(onB.settings).toMatchObject({ drone: b, edits: { kp } });
  expect(onB.settings.edits.wind).toBeUndefined();
  expect(onB.recentDrones).toEqual([{ drone: a, edits: { wind } }]);
  expect(switchDrone(onB, onB.recentDrones[0]).settings.edits).toEqual({ wind, kp });
});
