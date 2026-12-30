import { defaultData } from '../../src/data/backup';
import { getPlaceForecast } from '../../src/data/forecastService';
import { saveData } from '../../src/data/store';
import { strings } from '../../src/strings/en';
import { refreshWidget } from '../../src/widget/backgroundRefresh';
import { quietWidget } from '../../src/widget/QuietWidget';
import { statusWidget } from '../../src/widget/StatusWidget';
import { makeForecast, ottawa } from '../ui/helpers';

jest.mock('expo-sqlite/kv-store', () => require('../data/fakeStorage'));
jest.mock('../../src/data/forecastService', () => ({ getPlaceForecast: jest.fn() }));
jest.mock('../../src/widget/QuietWidget', () => ({ quietWidget: { updateSnapshot: jest.fn() } }));
jest.mock('../../src/widget/StatusWidget', () => ({ statusWidget: { updateSnapshot: jest.fn() } }));

const shown = () => (statusWidget.updateSnapshot as jest.Mock).mock.lastCall?.[0];

// Both looks always get the same data.
afterEach(() => expect((quietWidget.updateSnapshot as jest.Mock).mock.lastCall).toEqual((statusWidget.updateSnapshot as jest.Mock).mock.lastCall));

test('it shows the saved widget place', async () => {
  (getPlaceForecast as jest.Mock).mockResolvedValue(makeForecast({ startTime: new Date().toISOString() }));
  await saveData({ ...defaultData, places: [ottawa], widgetPlaceId: ottawa.id });
  await refreshWidget();
  expect(shown().place).toBe('Ottawa');
  expect(shown().hours[0].status).toBe('green');
});

test('without a widget place it asks for one and fetches nothing', async () => {
  (getPlaceForecast as jest.Mock).mockClear();
  await saveData({ ...defaultData, places: [ottawa] });
  await refreshWidget();
  expect(getPlaceForecast).not.toHaveBeenCalled();
  expect(shown().after.title).toBe(strings.widget.choosePlace);
});
