import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background, cornerRadius, fillMaxHeight, fillMaxSize, fillMaxWidth, height, openURL, padding, size, width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { noPlaceStates, type WidgetStates } from './widgetData';

// The understated look: a plain card that follows the phone's light or dark mode, with the result's colour on its edge.
// Like StatusWidget, it can only use what is inside it.
export function quietLayout({ place, url, hours, after }: WidgetStates, { colorScheme }: Pick<WidgetEnvironment, 'colorScheme'>) {
  'widget';
  const now = Date.now();
  const state = hours.find(({ until }) => now < until) ?? after;
  const isDark = colorScheme === 'dark';
  const text = isDark ? '#EEF2F5' : '#16202A';
  const muted = isDark ? '#A9B4BF' : '#55616D';
  return (
    <Row modifiers={[fillMaxSize(), background(isDark ? '#1B232B' : '#FFFFFF'), cornerRadius(20), openURL(url)]}>
      <Box modifiers={[width(14), fillMaxHeight(), background(isDark ? state.darkEdge : state.edge)]} />
      <Column modifiers={[fillMaxSize(), padding(14, 14, 14, 14)]}>
        <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
          <Image source={{ uri: 'widget_pin' }} tint={muted} modifiers={[size(16, 16)]} />
          <Text color={muted} maxLines={1} style={{ fontSize: 14, fontWeight: '500' }}>{place}</Text>
          <Box modifiers={[fillMaxWidth()]} contentAlignment="centerEnd">
            <Text color={muted} maxLines={1} style={{ fontSize: 12 }}>{state.age}</Text>
          </Box>
        </Row>
        <Column modifiers={[fillMaxSize()]} verticalArrangement="center">
          <Text color={text} maxLines={2} style={{ fontSize: 20, fontWeight: 'bold' }}>{state.title}</Text>
          {state.shortNext !== '' && <Spacer modifiers={[height(6)]} />}
          {state.shortNext !== '' && <Text color={muted} maxLines={2} style={{ fontSize: 14 }}>{state.shortNext}</Text>}
        </Column>
      </Column>
    </Row>
  );
}

export const quietWidget = createWidget('QuietWidget', quietLayout, noPlaceStates);
