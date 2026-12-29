import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { strings } from '../strings/en';
import { IconButton } from './IconButton';
import { SPACE, Words } from './kit';
import { useColors } from './theme';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

// A popup that rises from the bottom. A tap outside it, Close and the phone's back button all close it.
export function Sheet({ title, onClose, children }: SheetProps) {
  const colors = useColors();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <Pressable testID="sheet-outside" accessible={false} onPress={onClose} style={styles.outside} />
        <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.page }]}>
          <View style={[styles.top, { borderColor: colors.line }]}>
            <View style={styles.title}><Words kind="title">{title}</Words></View>
            <IconButton icon="close" label={strings.close} color={colors.text} onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end' },
  outside: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: { maxHeight: '88%', width: '100%', maxWidth: 640, alignSelf: 'center', borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: SPACE + 2, paddingRight: SPACE / 2, paddingVertical: SPACE / 2, borderBottomWidth: 1 },
  title: { flex: 1 },
  content: { padding: SPACE, gap: SPACE },
});
