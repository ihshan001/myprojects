/**
 * components.tsx — the small, composable kit every screen is built from.
 * Tap targets are ≥48dp; numbers use tabular figures; contrast passes sunlight.
 */

import React from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp,
  type TextInputProps, type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatMoney } from '../core/money';
import { radius, spacing, useTheme, type Theme } from '../theme';

export type IconName = keyof typeof Ionicons.glyphMap;

export function useStyles(fn: (t: Theme) => object) {
  const theme = useTheme();
  return StyleSheet.create(fn(theme) as never);
}

export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[{ flex: 1, backgroundColor: theme.bg }, style]}>{children}</View>;
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const theme = useTheme();
  const body = (
    <View style={[{
      backgroundColor: theme.surface, borderRadius: radius.lg, borderWidth: 1,
      borderColor: theme.border, padding: spacing.lg,
    }, style]}>
      {children}
    </View>
  );
  if (!onPress) return body;
  return <Pressable onPress={onPress} android_ripple={{ color: theme.primarySoft }}>{body}</Pressable>;
}

export function Button({
  title, onPress, variant = 'primary', icon, disabled, loading, compact, style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const bg = variant === 'primary' ? theme.primary
    : variant === 'danger' ? theme.danger
    : variant === 'success' ? theme.success
    : variant === 'secondary' ? theme.surfaceAlt
    : 'transparent';
  const fg = variant === 'secondary' ? theme.text
    : variant === 'ghost' ? theme.textSoft
    : '#FFFFFF';
  const border = variant === 'secondary' ? theme.borderStrong : 'transparent';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      android_ripple={{ color: 'rgba(255,255,255,0.18)' }}
      style={({ pressed }) => [{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        backgroundColor: bg, borderColor: border, borderWidth: 1,
        paddingVertical: compact ? 10 : 15, paddingHorizontal: compact ? 14 : 20,
        borderRadius: radius.md, minHeight: compact ? 42 : 52,
        opacity: disabled ? 0.45 : pressed ? 0.86 : 1,
      }, style]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={compact ? 16 : 19} color={fg} /> : null}
          <Text style={{ color: fg, fontSize: compact ? 14 : 16, fontWeight: '700' }} numberOfLines={1}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function TextButton({ title, onPress, icon, tone }: { title: string; onPress: () => void; icon?: IconName; tone?: 'danger' | 'primary' | 'muted' }) {
  const theme = useTheme();
  const color = tone === 'danger' ? theme.danger : tone === 'primary' ? theme.primary : theme.textSoft;
  return (
    <Pressable onPress={onPress} style={{
      flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 4,
    }} accessibilityRole="button">
      {icon ? <Ionicons name={icon} size={16} color={color} /> : null}
      <Text style={{ color, fontWeight: '600', fontSize: 14 }}>{title}</Text>
    </Pressable>
  );
}

type FieldProps = Omit<TextInputProps, 'style'> & {
  label?: string; hint?: string; error?: string; style?: StyleProp<ViewStyle>;
};

export function Field({ label, hint, error, style, ...props }: FieldProps) {
  const theme = useTheme();
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textSoft }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={theme.textMuted}
        {...props}
        style={[{
          backgroundColor: theme.surface, borderWidth: 1,
          borderColor: error ? theme.danger : theme.border,
          borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12,
          fontSize: 16, color: theme.text, minHeight: 48,
        }, style]}
      />
      {error ? <Text style={{ fontSize: 12, color: theme.danger }}>{error}</Text> : null}
      {hint && !error ? <Text style={{ fontSize: 12, color: theme.textMuted }}>{hint}</Text> : null}
    </View>
  );
}

export function MoneyText({
  minor, currency, size = 16, weight = '700', color, signed, hideSymbol,
}: {
  minor: number; currency: string; size?: number; weight?: '400' | '600' | '700' | '800';
  color?: string; signed?: boolean; hideSymbol?: boolean;
}) {
  const theme = useTheme();
  const text = formatMoney(minor, currency, { hideSymbol });
  const prefix = signed ? (minor > 0 ? '+' : minor < 0 ? '−' : '') : '';
  const body = signed ? text.replace('−', '') : text;
  return (
    <Text style={{
      fontSize: size, fontWeight: weight, color: color ?? theme.text,
      fontVariant: ['tabular-nums'],
    }}>
      {prefix}{body}
    </Text>
  );
}

/**
 * Shows a failed write. Screens used to fail silently: the spinner cleared but
 * nothing told the cashier the sale or the supplier never saved.
 */
export function ErrorBanner({ message, onDismiss, dismissLabel = 'Dismiss' }: { message?: string | null; onDismiss?: () => void; dismissLabel?: string }) {
  const theme = useTheme();
  if (!message) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: theme.dangerSoft, borderRadius: 12,
        paddingVertical: 10, paddingHorizontal: 12, marginBottom: 12,
      }}
    >
      <Ionicons name="alert-circle" size={18} color={theme.danger} />
      <Text style={{ flex: 1, fontSize: 13, color: theme.danger }}>{message}</Text>
      {onDismiss ? <Pressable onPress={onDismiss} accessibilityLabel={dismissLabel}><Ionicons name="close" size={18} color={theme.danger} /></Pressable> : null}
    </View>
  );
}

export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary'; icon?: IconName }) {
  const theme = useTheme();
  const map = {
    neutral: { bg: theme.surfaceAlt, fg: theme.textSoft },
    success: { bg: theme.successSoft, fg: theme.success },
    warning: { bg: theme.warningSoft, fg: theme.warning },
    danger: { bg: theme.dangerSoft, fg: theme.danger },
    info: { bg: theme.infoSoft, fg: theme.info },
    primary: { bg: theme.primarySoft, fg: theme.primary },
  }[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: map.bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' }}>
      {icon ? <Ionicons name={icon} size={11} color={map.fg} /> : null}
      <Text style={{ fontSize: 11, fontWeight: '700', color: map.fg }} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function StatTile({
  label, value, sub, icon, tone = 'neutral', onPress,
}: {
  label: string; value: string; sub?: string; icon?: IconName;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'primary' | 'info'; onPress?: () => void;
}) {
  const theme = useTheme();
  const tint = tone === 'success' ? theme.success : tone === 'warning' ? theme.warning
    : tone === 'danger' ? theme.danger : tone === 'primary' ? theme.primary
    : tone === 'info' ? theme.info : theme.textSoft;
  const bgSoft = tone === 'success' ? theme.successSoft : tone === 'warning' ? theme.warningSoft
    : tone === 'danger' ? theme.dangerSoft : tone === 'primary' ? theme.primarySoft
    : tone === 'info' ? theme.infoSoft : theme.surfaceAlt;
  return (
    <Card onPress={onPress} style={{ flex: 1, minWidth: 150, gap: 8, padding: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {icon ? (
          <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: bgSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon} size={16} color={tint} />
          </View>
        ) : null}
        <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted, flex: 1 }} numberOfLines={1}>{label}</Text>
      </View>
      <Text style={{ fontSize: 22, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }} numberOfLines={1}>{value}</Text>
      {sub ? <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={1}>{sub}</Text> : null}
    </Card>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: 10 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: theme.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={28} color={theme.textMuted} />
      </View>
      <Text style={{ fontSize: 17, fontWeight: '700', color: theme.text, textAlign: 'center' }}>{title}</Text>
      {body ? <Text style={{ fontSize: 14, color: theme.textMuted, textAlign: 'center', maxWidth: 320, lineHeight: 20 }}>{body}</Text> : null}
      {action}
    </View>
  );
}

export function SectionTitle({ title, action, icon }: { title: string; action?: React.ReactNode; icon?: IconName }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
        {icon ? <Ionicons name={icon} size={16} color={theme.textMuted} /> : null}
        <Text style={{ fontSize: 13, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.6, textTransform: 'uppercase' }} numberOfLines={1}>{title}</Text>
      </View>
      {action}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[{ height: 1, backgroundColor: theme.border }, style]} />;
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} style={{
      paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill,
      backgroundColor: selected ? theme.primary : theme.surfaceAlt,
      borderWidth: 1, borderColor: selected ? theme.primary : theme.border,
    }}>
      <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? '#fff' : theme.textSoft }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, tone, size = 20, label }: { icon: IconName; onPress: () => void; tone?: 'default' | 'danger' | 'primary'; size?: number; label?: string }) {
  const theme = useTheme();
  const color = tone === 'danger' ? theme.danger : tone === 'primary' ? theme.primary : theme.textSoft;
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityLabel={label ?? icon} style={({ pressed }) => ({
      width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
      backgroundColor: pressed ? theme.surfaceAlt : 'transparent',
    })}>
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function Row({ children, style, gap = 8, align }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number; align?: ViewStyle['alignItems'] }) {
  return <View style={[{ flexDirection: 'row', alignItems: align ?? 'center', gap }, style]}>{children}</View>;
}

export function KeyValue({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'success' | 'danger' | 'muted' }) {
  const theme = useTheme();
  const color = tone === 'success' ? theme.success : tone === 'danger' ? theme.danger : tone === 'muted' ? theme.textMuted : theme.text;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3, gap: 12 }}>
      <Text style={{ fontSize: strong ? 16 : 14, color: strong ? theme.text : theme.textMuted, fontWeight: strong ? '700' : '400' }}>{label}</Text>
      <Text style={{ fontSize: strong ? 18 : 14, color, fontWeight: strong ? '800' : '600', fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}

export { type Theme, useTheme };
