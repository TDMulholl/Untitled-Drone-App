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
  top?: ReactNode; // joined to the title, in the same colour
  topColors?: { back: string; text: string };
  children: ReactNode;
}

// A popup that rises from the bottom. A tap outside it, Close and the phone's back button all close it.
export function Sheet({ title, onClose, top, topColors, children }: SheetProps) {
  const colors = useColors();
  const { back, text } = topColors ?? { back: colors.card, text: colors.text };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <Pressable testID="sheet-outside" accessible={false} onPress={onClose} style={styles.outside} />
        <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.page }]}>
          <View testID="sheet-top" style={[styles.top, { backgroundColor: back, borderColor: top === undefined ? colors.line : back }]}>
            <View style={styles.title}><Words kind="title" style={{ color: text }}>{title}</Words></View>
            <IconButton icon="close" label={strings.close} color={text} onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            {top !== undefined && <View style={[styles.more, { backgroundColor: back }]}>{top}</View>}
            <View style={styles.content}>{children}</View>
          </ScrollView>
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
  more: { paddingHorizontal: SPACE + 2, paddingBottom: SPACE, gap: SPACE / 2 },
  content: { padding: SPACE, gap: SPACE },
});
