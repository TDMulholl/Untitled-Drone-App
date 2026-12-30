import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { StyleSheet, View } from 'react-native';

import { strings } from '../strings/en';

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const CANADA = { center: [-95, 56] as [number, number], zoom: 2.5 };

export interface Pin {
  latitude: number;
  longitude: number;
}

interface PinMapProps {
  pin: Pin | null;
  onDrop: (pin: Pin) => void;
}

// The map shows its own credit line, which must stay visible.
export function PinMap({ pin, onDrop }: PinMapProps) {
  return (
    <Map
      testID="pin-map" style={styles.map} mapStyle={MAP_STYLE} attribution accessibilityLabel={strings.addPlace.map}
      onPress={({ nativeEvent }) => {
        const [longitude, latitude] = nativeEvent.lngLat;
        onDrop({ latitude, longitude });
      }}
    >
      <Camera initialViewState={CANADA} />
      {pin && <Marker lngLat={[pin.longitude, pin.latitude]}><View style={styles.pin} /></Marker>}
    </Map>
  );
}

const styles = StyleSheet.create({
  map: { height: 340, borderRadius: 14, overflow: 'hidden' },
  pin: { width: 22, height: 22, borderRadius: 11, borderWidth: 4, borderColor: '#FFFFFF', backgroundColor: '#B3261E' },
});
