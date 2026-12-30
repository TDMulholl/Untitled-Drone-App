import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, paddingAll, size,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { noPlaceStates, type WidgetStates } from './widgetData';

// The same order as the main card on Preflight: place and age, the result, and what comes next.
// Android runs this again whenever it redraws the widget, even with the app closed and no network.
// It can only use what is inside it, plus the components from @expo/ui.
export function statusLayout({ place, url, hours, after }: WidgetStates) {
  'widget';
  const now = Date.now();
  const state = hours.find(({ until }) => now < until) ?? after;
  return (
    <Column modifiers={[fillMaxSize(), background(state.back), cornerRadius(20), paddingAll(14), openURL(url)]}>
      <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
        <Image source={{ uri: 'widget_pin' }} tint={state.text} modifiers={[size(16, 16)]} />
        <Text color={state.text} maxLines={1} style={{ fontSize: 14, fontWeight: '500' }}>{place}</Text>
        <Box modifiers={[fillMaxWidth()]} contentAlignment="centerEnd">
          <Text color={state.text} maxLines={1} style={{ fontSize: 12 }}>{state.age}</Text>
        </Box>
      </Row>
      <Column modifiers={[fillMaxSize()]} verticalArrangement="center">
        <Text color={state.text} maxLines={2} style={{ fontSize: 22, fontWeight: 'bold' }}>{state.title}</Text>
        {state.nextWindow !== '' && <Spacer modifiers={[height(6)]} />}
        {state.nextWindow !== '' && <Text color={state.text} maxLines={2} style={{ fontSize: 14, fontWeight: '500' }}>{state.nextWindow}</Text>}
      </Column>
    </Column>
  );
}

export const statusWidget = createWidget('StatusWidget', statusLayout, noPlaceStates);
