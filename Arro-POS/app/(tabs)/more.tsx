/** More — a menu of every secondary surface. */

import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Card, Row, Screen } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';
import { useAppStore } from '../../src/state/useAppStore';

const items = [
  { key: 'dayBook', icon: 'book-outline' as const, href: '/day-book' },
  { key: 'reports', icon: 'stats-chart-outline' as const, href: '/reports' },
  { key: 'heldBills', icon: 'pause-circle-outline' as const, href: '/held' },
  { key: 'expenses', icon: 'wallet-outline' as const, href: '/expenses' },
  { key: 'customers', icon: 'people-outline' as const, href: '/dues' },
  { key: 'products', icon: 'cube-outline' as const, href: '/inventory' },
  { key: 'import', icon: 'cloud-upload-outline' as const, href: '/import' },
  { key: 'backup', icon: 'save-outline' as const, href: '/backup' },
  { key: 'activity', icon: 'time-outline' as const, href: '/activity' },
  { key: 'settings', icon: 'settings-outline' as const, href: '/settings' },
];

export default function MoreScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const language = useAppStore((s) => s.language);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ paddingTop: insets.top + 10, paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
          <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text }}>{t('more.title')}</Text>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{business?.name} · {language.toUpperCase()}</Text>
        </View>

        <View style={{ paddingHorizontal: spacing.lg, gap: 10 }}>
          {items.map((item) => (
            <Pressable
              key={item.key}
              onPress={() => router.push(item.href as never)}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14,
                borderRadius: radius.lg, borderWidth: 1, borderColor: theme.border,
                backgroundColor: pressed ? theme.surfaceAlt : theme.surface,
              })}
            >
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={item.icon} size={19} color={theme.primary} />
              </View>
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: theme.text }}>{t(`more.${item.key}`)}</Text>
              <Ionicons name="chevron-forward" size={17} color={theme.textMuted} />
            </Pressable>
          ))}
        </View>

        <Card style={{ margin: spacing.lg, gap: 6, backgroundColor: theme.surfaceAlt }}>
          <Row gap={8}>
            <Ionicons name="cloud-offline-outline" size={16} color={theme.textMuted} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('common.offline')}</Text>
          </Row>
          <Text style={{ fontSize: 11, color: theme.textMuted, lineHeight: 16 }}>
            Arro POS stores every bill on this device. Nothing leaves unless you share or back up.
          </Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
