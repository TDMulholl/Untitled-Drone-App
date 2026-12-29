import { StyleSheet, Text, View } from 'react-native';

import { strings } from '../strings/en';

export default function FirstScreen() {
  return (
    <View style={styles.page}>
      <Text>{strings.appName}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
