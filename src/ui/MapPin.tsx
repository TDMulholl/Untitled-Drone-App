import { StyleSheet, View } from 'react-native';

// The chosen place on every map. Dark, because red means "do not fly" in this app. Maps are light in both themes.
export function MapPin() {
  return <View testID="map-pin" style={styles.pin} />;
}

const styles = StyleSheet.create({
  pin: { width: 20, height: 20, borderRadius: 10, borderWidth: 4, borderColor: '#FFFFFF', backgroundColor: '#14202B' },
});
