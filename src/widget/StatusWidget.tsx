import { Column, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, openURL, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { noPlaceStates, type WidgetStates } from './widgetData';

// Android runs this again whenever it redraws the widget, even with the app closed and no network.
// It can only use what is inside it, plus the components from @expo/ui.
export function statusLayout({ place, url, hours, after }: WidgetStates) {
  'widget';
  const now = Date.now();
  const state = hours.find(({ until }) => now < until) ?? after;
  return (
    <Column modifiers={[fillMaxSize(), background(state.back), cornerRadius(20), paddingAll(14), openURL(url)]}>
      <Text color={state.text} maxLines={1} style={{ fontSize: 14 }}>{place}</Text>
      <Text color={state.text} maxLines={2} style={{ fontSize: 22, fontWeight: 'bold' }}>{state.title}</Text>
      {state.reason !== '' && <Text color={state.text} maxLines={2} style={{ fontSize: 14 }}>{state.reason}</Text>}
      {state.nextWindow !== '' && <Text color={state.text} maxLines={2} style={{ fontSize: 14 }}>{state.nextWindow}</Text>}
      {state.age !== '' && <Text color={state.text} maxLines={1} style={{ fontSize: 12 }}>{state.age}</Text>}
    </Column>
  );
}

export const statusWidget = createWidget('StatusWidget', statusLayout, noPlaceStates);
