/** Purchase orders — every stock delivery we have ordered or received. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listPurchaseOrders } from '../src/db/repositories/procurement';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Card, Chip, EmptyState, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { PurchaseOrder, PurchaseStatus } from '../src/core/types';

const FILTERS: (PurchaseStatus | 'all')[] = ['all', 'draft', 'ordered', 'partial', 'received'];

export default function PurchasesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [filter, setFilter] = useState<PurchaseStatus | 'all'>('all');

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setOrders(await listPurchaseOrders(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const shown = filter === 'all' ? orders : orders.filter((o) => o.status === filter);
  const tone = (s: PurchaseStatus) =>
    s === 'received' ? 'success' : s === 'partial' ? 'warning' : s === 'cancelled' ? 'danger' : 'neutral';

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('purchases.title')}</Text>
        <IconButton icon="add" tone="primary" onPress={() => router.push('/purchase/new')} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 8, paddingBottom: 4 }}>
        {FILTERS.map((f) => (
          <Chip key={f} label={f === 'all' ? t('common.all') : t(`purchases.status.${f}`)} selected={filter === f} onPress={() => setFilter(f)} />
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }}>
        {shown.length === 0 ? (
          <EmptyState icon="receipt-outline" title={t('purchases.empty')} body={t('purchases.emptyBody')} />
        ) : (
          shown.map((o) => (
            <Card key={o.id} style={{ padding: spacing.md, gap: 8 }} onPress={() => router.push(`/purchase/${o.id}`)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{o.number}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {o.supplierName ?? t('purchases.noSupplier')} · {formatDate(o.createdAt)}
                  </Text>
                </View>
                <Badge tone={tone(o.status)} label={t(`purchases.status.${o.status}`)} />
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('purchases.total')}</Text>
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                  {formatMoney(o.totalMinor, currency)}
                </Text>
              </Row>
              {o.status === 'partial' ? (
                <Text style={{ fontSize: 11, color: theme.warning }}>{t('purchases.awaitingRest')}</Text>
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
