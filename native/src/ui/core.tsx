import type { ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Text as RNText, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, CircleAlert, type LucideIcon } from 'lucide-react-native';
import type { Tone } from '../lib/flow';
import { fonts, radius, space, useTheme } from './theme';

type Variant = 'title' | 'heading' | 'body' | 'bold' | 'small' | 'label';

const TEXT: Record<Variant, { fontFamily: string; fontSize: number; lineHeight: number }> = {
  title: { fontFamily: fonts.title, fontSize: 28, lineHeight: 34 },
  heading: { fontFamily: fonts.title, fontSize: 21, lineHeight: 27 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  bold: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
};

export function Text({ variant = 'body', color, style, ...props }: TextProps & { variant?: Variant; color?: string }) {
  const theme = useTheme();
  const heading = variant === 'title' || variant === 'heading';
  return <RNText accessibilityRole={heading ? 'header' : undefined} style={[TEXT[variant], { color: color ?? theme.text }, style]} {...props} />;
}

interface ScreenProps {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Stays above the keyboard and the navigation bar. */
  footer?: ReactNode;
  /** Screens inside the tab bar already clear the bottom edge. */
  inTabs?: boolean;
}

export function Screen({ children, refreshing = false, onRefresh, footer, inTabs }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = inTabs ? 0 : insets.bottom;
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={90} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: space.xl + (footer ? 0 : bottom) }}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.gold} colors={[theme.gold]} /> : undefined}
      >
        {children}
      </ScrollView>
      {footer ? (
        <View style={{ padding: space.md, paddingBottom: space.md + bottom, gap: space.sm, backgroundColor: theme.card, borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.border }}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[{ backgroundColor: theme.card, borderRadius: radius, borderWidth: 1, borderColor: theme.border, padding: space.md, gap: space.sm }, style]}>
      {children}
    </View>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 }}>
        <Text variant="heading">{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'quiet' | 'danger' | 'link';
  icon?: LucideIcon;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, tone = 'primary', icon: Icon, busy, disabled, style }: ButtonProps) {
  const theme = useTheme();
  const color = tone === 'primary' ? theme.onPrimary : tone === 'danger' ? theme.danger : tone === 'link' ? theme.gold : theme.text;
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: tone === 'link' ? 44 : 50, borderRadius: radius, paddingHorizontal: tone === 'link' ? space.sm : space.md, flexDirection: 'row', gap: space.sm,
          alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
          backgroundColor: tone === 'primary' ? theme.primary : 'transparent',
          borderWidth: tone === 'quiet' || tone === 'danger' ? 1 : 0, borderColor: tone === 'danger' ? theme.danger : theme.border,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={color} /> : Icon ? <Icon size={19} color={color} /> : null}
      <Text variant="bold" color={color} style={{ flexShrink: 1, textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, error, style, ...props }: TextInputProps & { label: string; hint?: string; error?: string }) {
  const theme = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        testID={label}
        placeholderTextColor={theme.muted}
        style={[
          {
            fontFamily: fonts.body, fontSize: 16, color: theme.text, backgroundColor: theme.card, borderWidth: 1, borderRadius: radius,
            borderColor: error ? theme.danger : theme.border, paddingHorizontal: 14, minHeight: 50,
          },
          props.multiline ? { minHeight: 120, paddingVertical: 12, textAlignVertical: 'top' } : null,
          style,
        ]}
        {...props}
      />
      {error ? <Text variant="small" color={theme.danger} accessibilityLiveRegion="polite">{error}</Text> : hint ? <Text variant="small" color={theme.muted}>{hint}</Text> : null}
    </View>
  );
}

export function Badge({ label, tone }: { label: string; tone: Tone }) {
  const [background, color] = useTheme().tones[tone];
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: background, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text variant="label" color={color} style={{ fontSize: 13, lineHeight: 18 }}>{label}</Text>
    </View>
  );
}

export function Chip({ label, selected, disabled, onPress }: { label: string; selected?: boolean; disabled?: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 44, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', borderWidth: 1, opacity: disabled ? 0.4 : 1,
        borderColor: selected ? theme.primary : theme.border, backgroundColor: selected ? theme.primary : theme.card,
      }}
    >
      <Text variant="label" color={selected ? theme.onPrimary : theme.text} style={disabled ? { textDecorationLine: 'line-through' } : undefined}>{label}</Text>
    </Pressable>
  );
}

export function Choices<T extends string>({ label, options, value, onChange }: { label?: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text variant="label">{label}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {options.map((option) => <Chip key={option.value} label={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />)}
      </View>
    </View>
  );
}

interface RowProps {
  title: string;
  subtitle?: string;
  note?: string;
  icon?: LucideIcon;
  right?: ReactNode;
  /** A button of its own beside the row; kept outside it so screen readers can reach both. */
  aside?: ReactNode;
  bold?: boolean;
  onPress?: () => void;
}

/** One tappable line of a list. */
export function Row({ title, subtitle, note, icon: Icon, right, aside, bold, onPress }: RowProps) {
  const theme = useTheme();
  const row = (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({ flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10, paddingHorizontal: space.md, backgroundColor: pressed ? theme.fill : 'transparent' })}
    >
      {Icon ? <Icon size={21} color={theme.gold} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant={bold === false ? 'body' : 'bold'}>{title}</Text>
        {subtitle ? <Text variant="small" color={theme.muted}>{subtitle}</Text> : null}
        {note ? <Text variant="small" color={theme.muted} numberOfLines={2}>{note}</Text> : null}
      </View>
      {right}
      {onPress ? <ChevronRight size={18} color={theme.muted} /> : null}
    </Pressable>
  );
  return aside ? <View style={{ flexDirection: 'row', alignItems: 'center' }}>{row}{aside}</View> : row;
}

export function IconButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 52, minHeight: 52, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={20} color={theme.danger} />
    </Pressable>
  );
}

export function List({ children }: { children: ReactNode[] }) {
  const theme = useTheme();
  return (
    <View style={{ backgroundColor: theme.card, borderRadius: radius, borderWidth: 1, borderColor: theme.border, overflow: 'hidden' }}>
      {children.filter(Boolean).map((child, index) => (
        <View key={index} style={index ? { borderTopWidth: 1, borderColor: theme.border } : undefined}>{child}</View>
      ))}
    </View>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  const theme = useTheme();
  return (
    <View accessibilityLabel={label} style={{ paddingVertical: space.xl * 2, alignItems: 'center' }}>
      <ActivityIndicator size="large" color={theme.gold} />
    </View>
  );
}

export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xl, paddingHorizontal: space.md }}>
      <Icon size={34} color={theme.gold} />
      <Text variant="heading" style={{ textAlign: 'center' }}>{title}</Text>
      {text ? <Text color={theme.muted} style={{ textAlign: 'center' }}>{text}</Text> : null}
      {action}
    </View>
  );
}

export function Notice({ text, tone = 'bad' }: { text: string; tone?: Tone }) {
  const [background, color] = useTheme().tones[tone];
  return (
    <View accessibilityLiveRegion="polite" accessibilityRole={tone === 'bad' ? 'alert' : undefined} style={{ flexDirection: 'row', gap: 10, backgroundColor: background, borderRadius: radius, padding: 14 }}>
      <CircleAlert size={20} color={color} />
      <Text variant="small" color={color} style={{ flex: 1 }}>{text}</Text>
    </View>
  );
}

interface Loadable<T> {
  data: T | undefined;
  error: Error | null;
  isPending: boolean;
  refetch: () => unknown;
}

/** The three states every list and record has before it can be shown. */
export function Load<T>({ query, children }: { query: Loadable<T>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) {
    return (
      <>
        {query.error ? <Notice tone="warn" text={`Showing what was loaded earlier. ${query.error.message}`} /> : null}
        {children(query.data)}
      </>
    );
  }
  if (query.isPending) return <Loading />;
  return <Empty icon={CircleAlert} title="Could not load this" text={query.error?.message} action={<Button label="Try again" tone="quiet" onPress={() => void query.refetch()} />} />;
}
