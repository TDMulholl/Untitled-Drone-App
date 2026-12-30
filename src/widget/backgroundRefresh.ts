import { BackgroundTaskResult, registerTaskAsync } from 'expo-background-task';
import { defineTask } from 'expo-task-manager';

import type { SavedData } from '../data/backup';
import { getPlaceForecast } from '../data/forecastService';
import { loadData } from '../data/store';
import { quietWidget } from './QuietWidget';
import { statusWidget } from './StatusWidget';
import { noPlaceStates, widgetStates, type WidgetStates } from './widgetData';

const TASK_NAME = 'refresh-widget';
const INTERVAL_MINUTES = 30;

// Both looks show the same place. One that isn't on the home screen just keeps the data.
function show(states: WidgetStates): void {
  statusWidget.updateSnapshot(states);
  quietWidget.updateSnapshot(states);
}

export async function refreshWidget(saved?: SavedData): Promise<void> {
  const data = saved ?? (await loadData());
  const place = data.places.find(({ id }) => id === data.widgetPlaceId);
  if (!place) {
    show(noPlaceStates);
    return;
  }
  const now = new Date();
  show(widgetStates(place, await getPlaceForecast(place, data, { now }), now, data));
}

// Defined when the app starts, also when Android starts it only for this task.
defineTask(TASK_NAME, async () => {
  try {
    await refreshWidget();
    return BackgroundTaskResult.Success;
  } catch {
    return BackgroundTaskResult.Failed;
  }
});

export const startWidgetRefresh = () => registerTaskAsync(TASK_NAME, { minimumInterval: INTERVAL_MINUTES });
