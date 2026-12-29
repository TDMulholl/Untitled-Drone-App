import { BackgroundTaskResult, registerTaskAsync } from 'expo-background-task';
import { defineTask } from 'expo-task-manager';

import type { SavedData } from '../data/backup';
import { getPlaceForecast } from '../data/forecastService';
import { loadData } from '../data/store';
import { statusWidget } from './StatusWidget';
import { noPlaceStates, widgetStates } from './widgetData';

const TASK_NAME = 'refresh-widget';
const INTERVAL_MINUTES = 30;

export async function refreshWidget(saved?: SavedData): Promise<void> {
  const data = saved ?? (await loadData());
  const place = data.places.find(({ id }) => id === data.widgetPlaceId);
  if (!place) {
    statusWidget.updateSnapshot(noPlaceStates);
    return;
  }
  const now = new Date();
  statusWidget.updateSnapshot(widgetStates(place, await getPlaceForecast(place, data, { now }), now, data));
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
