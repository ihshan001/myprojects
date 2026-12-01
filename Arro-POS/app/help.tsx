/**
 * Help — short answers to the questions a shop actually asks, written for a
 * cashier mid-shift rather than as a manual.
 *
 * Every entry here describes something the app really does. Anything not yet
 * built says so plainly instead of describing an imagined feature.
 */

import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, IconButton, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

const TOPICS = [
  'firstSale',
  'discounts',
  'returns',
  'stock',
  'dues',
  'suppliers',
  'shops',
  'backup',
  'printing',
  'offline',
] as const;

export default function HelpScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>('firstSale');

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('help.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }}>
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('help.intro')}</Text>

        {TOPICS.map((key) => {
          const isOpen = open === key;
          return (
            <Card key={key} style={{ gap: 6 }}>
              <Pressable
                onPress={() => setOpen(isOpen ? null : key)}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              >
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '800', color: theme.text }}>{t(`help.q.${key}`)}</Text>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={theme.textMuted} />
              </Pressable>
              {isOpen ? (
                <Text style={{ fontSize: 13, lineHeight: 20, color: theme.textSoft }}>{t(`help.a.${key}`)}</Text>
              ) : null}
            </Card>
          );
        })}

        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('help.notBuilt')}</Text>
          <Text style={{ fontSize: 12, lineHeight: 18, color: theme.textMuted }}>{t('help.notBuiltBody')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
