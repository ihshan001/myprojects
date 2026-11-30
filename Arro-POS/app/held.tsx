/** Held bills — park a cart, serve the next customer, come back. */

import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { deleteHeldBill, listHeldBills } from '../src/db/repositories';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Card, EmptyState, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDateTime } from '../src/lib/format';
import type { HeldBill } from '../src/core/types';

export default function HeldScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const restoreCart = useAppStore((s) => s.restoreCart);
  const currency = business?.currency ?? 'LKR';
  const [bills, setBills] = useState<HeldBill[]>([]);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setBills(await listHeldBills(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const resume = async (bill: HeldBill) => {
    try {
      const cart = JSON.parse(bill.cartJson);
      restoreCart(cart);
      const db = await getDatabase();
      await deleteHeldBill(db, bill.id);
      router.replace('/(tabs)/bill');
    } catch {
      // A corrupt park file is dropped rather than blocking the counter.
      const db = await getDatabase();
      await deleteHeldBill(db, bill.id);
      await load();
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('billing.heldBills')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + 32 }}>
        {bills.length === 0 ? <EmptyState icon="pause-circle-outline" title={t('common.empty')} body={t('billing.holdHint')} /> : null}
        {bills.map((bill) => {
          let total = 0;
          try {
            const parsed = JSON.parse(bill.cartJson);
            total = (parsed.lines ?? []).reduce((s: number, l: { unitPriceMinor: number; qtyMilli: number }) => s + Math.round((l.unitPriceMinor * l.qtyMilli) / 1000), 0);
          } catch { total = 0; }
          return (
            <Card key={bill.id} style={{ gap: 8 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }} numberOfLines={1}>{bill.label ?? '—'}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{formatDateTime(bill.createdAt)}</Text>
                </View>
                <Badge tone="info" label={formatMoney(total, currency)} />
              </Row>
              <Row gap={8} style={{ justifyContent: 'flex-end' }}>
                <IconButton icon="trash-outline" tone="danger" onPress={() => { void (async () => {
                  const db = await getDatabase();
                  await deleteHeldBill(db, bill.id);
                  await load();
                })(); }} />
                <Pressable onPress={() => void resume(bill)} style={{ backgroundColor: theme.primary, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 16 }}>
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{t('billing.resume')}</Text>
                </Pressable>
              </Row>
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
