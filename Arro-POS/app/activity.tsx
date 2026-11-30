/** Activity log — a plain-language audit trail kept on the device. */

import React, { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../src/db';
import { listActivity } from '../src/db/repositories';
import { useAppStore } from '../src/state/useAppStore';
import { Card, EmptyState, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDateTime } from '../src/lib/format';

export default function ActivityScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const [entries, setEntries] = useState<{ id: string; action: string; detail: string | null; createdAt: string }[]>([]);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setEntries(await listActivity(db, business.id, 200));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('more.activity')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 8 }}>
        {entries.length === 0 ? <EmptyState icon="time-outline" title={t('common.empty')} /> : null}
        {entries.map((e) => (
          <Card key={e.id} style={{ padding: spacing.md }}>
            <Row gap={10}>
              <Ionicons name="ellipse" size={8} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }}>{e.action.replace(/_/g, ' ')}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{e.detail ?? ''}</Text>
              </View>
              <Text style={{ fontSize: 10, color: theme.textMuted }}>{formatDateTime(e.createdAt)}</Text>
            </Row>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
