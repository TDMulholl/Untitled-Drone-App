import { Camera, ImageSource, Layer, Map, Marker } from '@maplibre/maplibre-react-native';
import { StyleSheet } from 'react-native';

import type { Place } from '../data/placeSearch';
import type { RadarArea } from '../data/radar';
import { strings } from '../strings/en';
import { MapPin } from './MapPin';
import { MAP_STYLE } from './PinMap';

interface RadarMapProps {
  place: Place;
  area: RadarArea;
  image: string | null; // on the phone
  noCoverage: string | null;
}

// The rain around a place. The map shows its own credit line, which must stay visible.
export function RadarMap({ place, area, image, noCoverage }: RadarMapProps) {
  const center: [number, number] = [place.longitude, place.latitude];
  return (
    <Map testID="radar-map" style={styles.map} mapStyle={MAP_STYLE} attribution accessibilityLabel={strings.radar.map}>
      <Camera initialViewState={{ center, zoom: 7 }} minZoom={5} maxZoom={11} />
      {noCoverage !== null && (
        <ImageSource id="no-coverage" url={noCoverage} coordinates={area.corners}>
          <Layer id="no-coverage" type="raster" paint={{ 'raster-opacity': 0.9 }} />
        </ImageSource>
      )}
      {/* One source for all times: the map keeps the old image until the next one is ready. */}
      {image !== null && (
        <ImageSource id="radar" url={image} coordinates={area.corners}>
          <Layer id="radar" type="raster" paint={{ 'raster-opacity': 0.75, 'raster-fade-duration': 0 }} />
        </ImageSource>
      )}
      <Marker lngLat={center}><MapPin /></Marker>
    </Map>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
});
