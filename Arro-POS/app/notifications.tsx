/**
 * Notifications — local alerts (low stock, expiring batches, dues).
 * Generated on device; nothing is pushed from a server.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../src/db';
import {
  listNotifications, markAllRead, pushNotification, unreadCount,
} from '../src/db/repositories/backoffice';
import { lowStockProducts } from '../src/db/repositories';
import { expiringBatches } from '../src/db/repositories/stock';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, EmptyState, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { AppNotification } from '../src/core/types';

export default function NotificationsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [list, setList] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listNotifications(db, business.id));
    setUnread(await unreadCount(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  /** Scan the shop's own data and raise alerts for anything urgent. */
  const scan = async () => {
    if (!business) return;
    setBusy(true);
    try {
      const db = await getDatabase();
      const low = await lowStockProducts(db, business.id);
      if (low.length > 0) {
        await pushNotification(db, {
          businessId: business.id, kind: 'low_stock',
          title: t('notifications.lowStockTitle', { n: low.length }),
          body: low.slice(0, 5).map((p) => p.name).join(', '),
        });
      }
      const expiring = await expiringBatches(db, business.id, 7);
      if (expiring.length > 0) {
        await pushNotification(db, {
          businessId: business.id, kind: 'expiry',
          title: t('notifications.expiryTitle', { n: expiring.length }),
          body: expiring.slice(0, 5).map((e) => e.productName).join(', '),
        });
      }
      if (low.length === 0 && expiring.length === 0) {
        await pushNotification(db, {
          businessId: business.id, kind: 'all_clear',
          title: t('notifications.allClear'),
        });
      }
      await load();
    } finally {
      setBusy(false);
    }
  };

  const tone = (kind: string) => (kind === 'low_stock' ? 'danger' : kind === 'expiry' ? 'warning' : 'success');

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('notifications.title')}</Text>
        {unread > 0 ? <Badge tone="danger" label={String(unread)} /> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }}>
        <Row gap={8}>
          <Button compact title={t('notifications.scan')} onPress={scan} loading={busy} disabled={busy} icon="refresh-outline" style={{ flex: 1 }} />
          <Button compact title={t('notifications.markRead')} variant="secondary" onPress={() => void (async () => {
            const db = await getDatabase();
            await markAllRead(db, business!.id);
            await load();
          })()} style={{ flex: 1 }} />
        </Row>

        {list.length === 0 ? (
          <EmptyState icon="notifications-outline" title={t('notifications.empty')} body={t('notifications.emptyBody')} />
        ) : (
          list.map((n) => (
            <Card key={n.id} style={{ padding: spacing.md, gap: 6, opacity: n.readAt ? 0.65 : 1 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Ionicons
                    name={n.kind === 'low_stock' ? 'alert-circle' : n.kind === 'expiry' ? 'hourglass' : 'checkmark-circle'}
                    size={16}
                    color={n.kind === 'low_stock' ? theme.danger : n.kind === 'expiry' ? theme.warning : theme.success}
                  />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text, flex: 1 }}>{n.title}</Text>
                </View>
                <Badge tone={tone(n.kind)} label={formatDate(n.createdAt)} />
              </Row>
              {n.body ? <Text style={{ fontSize: 12, color: theme.textSoft }}>{n.body}</Text> : null}
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
