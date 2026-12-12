import { useEffect, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type AccessibilityRole,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/context/SettingsContext';
import { radius, space, type Theme } from '@/theme/theme';

/** Anillo de foco de alto contraste, visible con teclado (WCAG 2.4.7 / 2.4.11). */
export function focusRing(theme: Theme, focused: boolean): ViewStyle {
  if (!focused) return {};
  return Platform.OS === 'web'
    ? ({ outlineStyle: 'solid', outlineWidth: 3, outlineColor: theme.focus, outlineOffset: 2 } as ViewStyle)
    : { borderColor: theme.focus, borderWidth: 3 };
}

type FocusableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((s: { pressed: boolean; focused: boolean }) => StyleProp<ViewStyle>);
  children?: ReactNode;
};

/** Pressable con estado de foco propio y anillo visible. */
export function Focusable({ style, onFocus, onBlur, children, ...rest }: FocusableProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      {...rest}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={({ pressed }) => [
        typeof style === 'function' ? style({ pressed, focused }) : style,
        focusRing(theme, focused),
      ]}>
      {children}
    </Pressable>
  );
}

export function AppText({
  children,
  variant = 'body',
  style,
  muted,
  role,
  ...rest
}: {
  children: ReactNode;
  variant?: 'title' | 'h2' | 'h3' | 'body' | 'small' | 'braille';
  style?: StyleProp<TextStyle>;
  muted?: boolean;
  role?: AccessibilityRole;
  accessibilityLabel?: string;
  nativeID?: string;
  selectable?: boolean;
  numberOfLines?: number;
  accessibilityLiveRegion?: 'none' | 'polite' | 'assertive';
  testID?: string;
}) {
  const theme = useTheme();
  const isHeading = variant === 'title' || variant === 'h2' || variant === 'h3';
  const webLevel = variant === 'title' ? 1 : variant === 'h2' ? 2 : 3;
  return (
    <Text
      {...rest}
      accessibilityRole={role ?? (isHeading ? 'header' : undefined)}
      // aria-level para NVDA/JAWS: navegación por encabezados (H)
      {...(Platform.OS === 'web' && isHeading ? ({ 'aria-level': webLevel } as object) : {})}
      style={[styles[variant], { color: muted ? theme.textMuted : theme.text }, style]}>
      {children}
    </Text>
  );
}

export function Screen({
  children,
  scroll = true,
  maxWidth = 960,
  label,
  title,
}: {
  children: ReactNode;
  scroll?: boolean;
  maxWidth?: number;
  label?: string;
  /** Título del documento (WCAG 2.4.2): lo anuncian los lectores al cambiar de pantalla. */
  title?: string;
}) {
  const theme = useTheme();
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined' && title) {
      document.title = `${title} · Braille Universal`;
    }
  }, [title]);
  const inner = (
    <View
      style={[styles.screenInner, { maxWidth }]}
      nativeID="main-content"
      accessibilityLabel={label}
      {...(Platform.OS === 'web' ? ({ role: 'main' } as object) : {})}>
      {children}
    </View>
  );
  if (!scroll) return <View style={[styles.flex, { backgroundColor: theme.bg }]}>{inner}</View>;
  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.bg }]}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled">
      {inner}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, style]}>{children}</View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  hint,
  accessibilityLabel,
  style,
  testID,
  compact,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: ReactNode;
  disabled?: boolean;
  hint?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  compact?: boolean;
}) {
  const theme = useTheme();
  const bg =
    variant === 'primary' ? theme.primary : variant === 'danger' ? theme.danger : variant === 'secondary' ? theme.surfaceAlt : 'transparent';
  const fg = variant === 'primary' ? theme.onPrimary : variant === 'danger' ? theme.bg : theme.text;
  return (
    <Focusable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        { backgroundColor: bg, borderColor: variant === 'ghost' ? theme.border : bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {icon}
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </Focusable>
  );
}

export function ToggleRow({
  label,
  description,
  value,
  onChange,
  testID,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Focusable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked: value }}
      {...(Platform.OS === 'web' ? ({ 'aria-checked': value } as object) : {})}
      onPress={() => onChange(!value)}
      style={[styles.toggleRow, { borderColor: theme.border }]}>
      <View style={styles.flex}>
        <AppText style={styles.bold}>{label}</AppText>
        {description ? (
          <AppText variant="small" muted>
            {description}
          </AppText>
        ) : null}
      </View>
      {/* Interruptor puramente visual: la fila completa es el control accesible. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.switchTrack,
          { backgroundColor: value ? theme.primary : theme.surfaceAlt, borderColor: theme.border },
        ]}>
        <View
          style={[
            styles.switchThumb,
            { backgroundColor: value ? theme.onPrimary : theme.text, alignSelf: value ? 'flex-end' : 'flex-start' },
          ]}
        />
      </View>
    </Focusable>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.segmentWrap} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText style={styles.bold}>{label}</AppText>
      <View style={styles.segmentRow}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Focusable
              key={o.value}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityState={{ checked: selected }}
              {...(Platform.OS === 'web' ? ({ 'aria-checked': selected } as object) : {})}
              onPress={() => onChange(o.value)}
              style={[
                styles.segment,
                { borderColor: theme.border, backgroundColor: selected ? theme.primary : theme.surface },
              ]}>
              <Text style={{ color: selected ? theme.onPrimary : theme.text, fontWeight: '700', fontSize: 16 }}>
                {o.label}
              </Text>
            </Focusable>
          );
        })}
      </View>
    </View>
  );
}

export type TextInputRef = ComponentRef<typeof TextInput>;

export function Field({
  label,
  error,
  style,
  ref,
  ...rest
}: TextInputProps & { label: string; error?: string | null; ref?: Ref<TextInputRef> }) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldWrap}>
      <AppText style={styles.bold}>{label}</AppText>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={theme.textMuted}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          styles.input,
          { color: theme.text, borderColor: error ? theme.danger : theme.border, backgroundColor: theme.surface },
          focusRing(theme, focused),
          style,
        ]}
      />
      {error ? (
        <AppText variant="small" style={{ color: theme.danger }} role="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

export function Banner({ tone, children }: { tone: 'info' | 'error' | 'success' | 'warning'; children: ReactNode }) {
  const theme = useTheme();
  const color =
    tone === 'error' ? theme.danger : tone === 'success' ? theme.success : tone === 'warning' ? theme.warning : theme.primary;
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'summary'}
      accessibilityLiveRegion="polite"
      style={[styles.banner, { borderColor: color, backgroundColor: theme.surface }]}>
      <Text style={{ color: theme.text, fontSize: 16, lineHeight: 22 }}>{children}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  scrollContent: { flexGrow: 1, alignItems: 'center' },
  screenInner: { width: '100%', padding: space(2), gap: space(2), alignSelf: 'center' },
  title: { fontSize: 30, fontWeight: '800', lineHeight: 36 },
  h2: { fontSize: 22, fontWeight: '800', lineHeight: 28 },
  h3: { fontSize: 18, fontWeight: '700', lineHeight: 24 },
  body: { fontSize: 17, lineHeight: 25 },
  small: { fontSize: 15, lineHeight: 21 },
  braille: { fontSize: 34, lineHeight: 44, letterSpacing: 2 },
  card: { borderRadius: radius.md, borderWidth: 1.5, padding: space(2), gap: space(1.5) },
  button: {
    minHeight: 52,
    minWidth: 52,
    paddingHorizontal: space(2.5),
    borderRadius: radius.md,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(1),
  },
  buttonCompact: { minHeight: 44, paddingHorizontal: space(1.5) },
  buttonText: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    paddingVertical: space(1.5),
    paddingHorizontal: space(1),
    borderBottomWidth: 1,
    minHeight: 56,
    borderRadius: radius.sm,
  },
  segmentWrap: { gap: space(1) },
  segmentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  segment: { minHeight: 48, paddingHorizontal: space(2), borderRadius: radius.sm, borderWidth: 2, justifyContent: 'center' },
  fieldWrap: { gap: space(0.75) },
  input: { minHeight: 52, borderWidth: 2, borderRadius: radius.sm, paddingHorizontal: space(1.5), fontSize: 17 },
  switchTrack: { width: 56, height: 32, borderRadius: 16, borderWidth: 2, padding: 2, justifyContent: 'center' },
  switchThumb: { width: 24, height: 24, borderRadius: 12 },
  banner: { borderLeftWidth: 6, borderWidth: 1.5, borderRadius: radius.sm, padding: space(1.5) },
});
