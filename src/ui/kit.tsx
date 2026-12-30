import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors } from './theme';

export const SPACE = 12;
const SMALLEST_TOUCH = 48;

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Page({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <ScrollView style={{ backgroundColor: colors.page }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  bar?: { title: string; icon: IconName }; // a coloured title across the top, for the sections of Settings
}

export function Card({ children, style, testID, bar }: CardProps) {
  const colors = useColors();
  return (
    <View testID={testID} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, bar && styles.barCard, style]}>
      {bar && (
        <View style={[styles.bar, { backgroundColor: colors.titleBar }]}>
          <MaterialCommunityIcons name={bar.icon} size={24} color={colors.accent} />
          <Words kind="title" style={[styles.barTitle, { color: colors.accent }]}>{bar.title}</Words>
        </View>
      )}
      {children}
    </View>
  );
}

type TextKind = 'title' | 'heading' | 'body' | 'muted' | 'warning';

interface WordsProps {
  children: ReactNode;
  kind?: TextKind;
  style?: StyleProp<TextStyle>;
  testID?: string;
}

export function Words({ children, kind = 'body', style, testID }: WordsProps) {
  const colors = useColors();
  const color = kind === 'muted' ? colors.muted : kind === 'warning' ? colors.warning : colors.text;
  const isHeading = kind === 'title' || kind === 'heading';
  return (
    <Text testID={testID} accessibilityRole={isHeading ? 'header' : undefined} style={[styles[kind], { color }, style]}>
      {children}
    </Text>
  );
}

interface LinkTextProps {
  label: string;
  detail: string;
  onPress: () => void;
}

export function LinkText({ label, detail, onPress }: LinkTextProps) {
  const colors = useColors();
  return (
    <Tappable accessibilityRole="link" accessibilityLabel={label} accessibilityHint={detail} onPress={onPress} style={styles.link}>
      <Text style={[styles.buttonText, styles.linkText, { color: colors.accent }]}>{label}</Text>
      <Words kind="muted">{detail}</Words>
    </Tappable>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: 'main' | 'plain';
  isSmall?: boolean;
  disabled?: boolean;
  touchSpace?: number; // above and below, where a touch also counts
  spokenLabel?: string; // for screen readers, when the label alone is unclear
  icon?: IconName; // before the label
}

export function Button({ label, onPress, kind = 'main', isSmall = false, disabled = false, touchSpace = 0, spokenLabel = label, icon }: ButtonProps) {
  const colors = useColors();
  const isMain = kind === 'main';
  // A button that cannot be used is grey, so it never looks like a touched one.
  const look = disabled ? { borderColor: colors.border, backgroundColor: colors.page } : { borderColor: colors.accent, backgroundColor: isMain ? colors.accent : colors.control };
  const textColor = disabled ? colors.muted : isMain ? colors.onAccent : colors.accent;
  return (
    <Tappable
      accessibilityRole="button" accessibilityLabel={spokenLabel} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      hitSlop={{ top: touchSpace, bottom: touchSpace }}
      style={[styles.button, look, isSmall && styles.smallButton]}
    >
      {icon && <MaterialCommunityIcons name={icon} size={22} color={textColor} />}
      <Text style={[styles.buttonText, isSmall && styles.smallText, { color: textColor }]}>{label}</Text>
    </Tappable>
  );
}

interface ChoicesProps<Value extends string> {
  options: readonly { value: Value; label: string }[];
  selected: Value;
  onSelect: (value: Value) => void;
}

export function Choices<Value extends string>({ options, selected, onSelect }: ChoicesProps<Value>) {
  const colors = useColors();
  return (
    <View style={styles.choices}>
      {options.map(({ value, label }) => {
        const isSelected = value === selected;
        return (
          <Tappable
            key={value} accessibilityRole="radio" accessibilityState={{ checked: isSelected }} accessibilityLabel={label}
            onPress={() => onSelect(value)}
            style={[styles.choice, { borderColor: isSelected ? colors.accent : colors.controlBorder, backgroundColor: isSelected ? colors.accent : colors.control }]}
          >
            <Text style={[styles.choiceText, { color: isSelected ? colors.onAccent : colors.text }]}>{label}</Text>
          </Tappable>
        );
      })}
    </View>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onSubmit?: () => void;
  isNumber?: boolean;
  unit?: string;
  action?: ReactNode; // a button beside the label
  maxLength?: number;
  isTall?: boolean; // room for a few lines
}

export function Field({ label, value, onChangeText, onSubmit, isNumber = false, unit, action, maxLength, isTall = false }: FieldProps) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <View style={styles.fieldTop}>
        <Words kind="muted" style={styles.switchText}>{unit ? `${label} (${unit})` : label}</Words>
        {action}
      </View>
      <TextInput
        accessibilityLabel={label} value={value} onChangeText={onChangeText} onSubmitEditing={onSubmit}
        keyboardType={isNumber ? 'numeric' : 'default'} returnKeyType={isTall ? 'default' : onSubmit ? 'search' : 'done'}
        maxLength={maxLength} multiline={isTall}
        style={[styles.input, isTall && styles.tallInput, { color: colors.text, borderColor: colors.muted, backgroundColor: colors.card }]}
      />
    </View>
  );
}

interface ToggleProps {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

export function Toggle({ label, detail, value, onChange }: ToggleProps) {
  const colors = useColors();
  return (
    <Switch
      accessibilityLabel={label} accessibilityHint={detail} value={value} onValueChange={onChange}
      trackColor={{ true: colors.switchOn, false: colors.switchOff }} thumbColor="#FFFFFF"
    />
  );
}

export function SwitchRow({ label, detail, value, onChange }: ToggleProps) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchText}>
        <Words>{label}</Words>
        {detail !== undefined && <Words kind="muted">{detail}</Words>}
      </View>
      <Toggle label={label} detail={detail} value={value} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: SPACE, gap: SPACE, paddingBottom: SPACE * 3 },
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: SPACE + 2, gap: SPACE / 2 },
  barCard: { overflow: 'hidden', paddingTop: 0 },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: SPACE - 4, marginHorizontal: -(SPACE + 2), marginBottom: SPACE / 3,
    paddingHorizontal: SPACE + 2, paddingVertical: SPACE - 3,
  },
  barTitle: { flex: 1 },
  title: { ...TEXT.title, fontWeight: '700' },
  heading: { ...TEXT.heading, fontWeight: '600' },
  body: TEXT.body,
  muted: TEXT.note,
  warning: { ...TEXT.body, fontWeight: '500' },
  button: {
    minHeight: SMALLEST_TOUCH, borderRadius: 12, borderWidth: 1, paddingHorizontal: SPACE + 4, paddingVertical: SPACE / 2,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE - 4,
  },
  smallButton: { minHeight: 40, paddingHorizontal: SPACE },
  smallText: TEXT.note,
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE, minHeight: SMALLEST_TOUCH },
  switchText: { flex: 1 },
  link: { minHeight: SMALLEST_TOUCH, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline', textAlign: 'left' },
  buttonText: { ...TEXT.body, flexShrink: 1, fontWeight: '600', textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE / 2 },
  choice: { minHeight: SMALLEST_TOUCH, borderRadius: 24, borderWidth: 1, paddingHorizontal: SPACE + 2, justifyContent: 'center' },
  choiceText: { ...TEXT.note, fontWeight: '600' },
  field: { gap: 4 },
  fieldTop: { flexDirection: 'row', alignItems: 'center' },
  input: { minHeight: SMALLEST_TOUCH, borderRadius: 10, borderWidth: 1, paddingHorizontal: SPACE, fontSize: TEXT.body.fontSize },
  tallInput: { minHeight: 80, maxHeight: 160, paddingVertical: SPACE - 2, textAlignVertical: 'top' },
});
