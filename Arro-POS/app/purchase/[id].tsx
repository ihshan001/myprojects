/**
 * Purchase order detail — review, then receive the delivery into stock.
 * Receiving is partial-friendly: tick the quantities that actually arrived.
 */

import { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../../src/db';
import {
  deletePurchaseOrder, getPurchaseItems, getPurchaseOrder, receivePurchase,
  setPurchaseStatus,
} from '../../src/db/repositories/procurement';
import { parseMoney, formatMoney } from '../../src/core/money';
import { useAppStore } from '../../src/state/useAppStore';
import { Badge, Button, Card, ErrorBanner, IconButton, KeyValue, Row, Screen, SectionTitle, TextButton } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';
import { formatDate } from '../../src/lib/format';
import type { PurchaseItem, PurchaseOrder } from '../../src/core/types';

import { runAction } from '../../src/lib/runAction';
export default function PurchaseDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [receiving, setReceiving] = useState(false);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business || !id) return;
    const db = await getDatabase();
    setOrder(await getPurchaseOrder(db, id));
    setItems(await getPurchaseItems(db, id));
  }, [business, id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const startReceive = () => {
    const next: Record<string, string> = {};
    for (const it of items) {
      const left = (it.qtyMilli - it.receivedMilli) / 1000;
      if (left > 0) next[it.id] = String(left);
    }
    setQty(next);
    setReceiving(true);
  };

  const confirmReceive = async () => {
    if (!order) return;
    await runAction(async () => {
      const db = await getDatabase();
      const lines = Object.entries(qty)
        .map(([itemId, v]) => ({ itemId, qtyMilli: Math.round(parseMoney(v) * 1000) }))
        .filter((l) => l.qtyMilli > 0);
      if (lines.length === 0) { setReceiving(false); return; }
      const res = await receivePurchase(db, order.id, lines, 'Owner');
      setReceiving(false);
      await load();
      Alert.alert(
        t('purchases.received'),
        t('purchases.receivedBody', { status: t(`purchases.status.${res.status}`) }),
      );
    }, {
      setBusy,
      onError: setErr,
    });
  };

  const remove = () => {
    if (!order) return;
    Alert.alert(t('purchases.deleteTitle'), t('purchases.deleteBody'), [
      { text: t('action.cancel'), style: 'cancel' },
      {
        text: t('action.delete'),
        style: 'destructive',
        onPress: () => void (async () => {
          const db = await getDatabase();
          await deletePurchaseOrder(db, order.id);
          router.back();
        })(),
      },
    ]);
  };

  if (!order) return null;

  const canReceive = order.status === 'ordered' || order.status === 'partial' || order.status === 'draft';
  const tone = order.status === 'received' ? 'success' : order.status === 'partial' ? 'warning' : 'neutral';

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text }}>{order.number}</Text>
          <Text style={{ fontSize: 11, color: theme.textMuted }}>{formatDate(order.createdAt)}</Text>
        </View>
        <Badge tone={tone} label={t(`purchases.status.${order.status}`)} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + 100 }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 8 }}>
          <KeyValue label={t('purchases.supplier')} value={order.supplierName ?? t('purchases.noSupplier')} strong />
          {order.expectedAt ? <KeyValue label={t('purchases.expected')} value={formatDate(order.expectedAt)} /> : null}
          {order.receivedAt ? <KeyValue label={t('purchases.receivedAt')} value={formatDate(order.receivedAt)} /> : null}
          {order.note ? <KeyValue label={t('common.notes')} value={order.note} /> : null}
        </Card>

        <SectionTitle title={t('purchases.items')} icon="cube-outline" />
        {items.map((it) => {
          const left = it.qtyMilli - it.receivedMilli;
          const done = left <= 0;
          return (
            <Card key={it.id} style={{ gap: 8 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }}>{it.name}</Text>
                {done ? <Badge tone="success" label={t('purchases.receivedAll')} /> : null}
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  {t('purchases.ordered')} {(it.qtyMilli / 1000).toFixed(2)} {it.unit}
                  {it.receivedMilli > 0 ? ` · ${t('purchases.got')} ${(it.receivedMilli / 1000).toFixed(2)}` : ''}
                </Text>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                  {formatMoney(it.lineTotalMinor, currency)}
                </Text>
              </Row>
              {receiving && !done ? (
                <Row gap={8}>
                  <Text style={{ fontSize: 12, color: theme.textSoft, alignSelf: 'center' }}>{t('purchases.receiveNow')}</Text>
                  <TextInput
                    value={qty[it.id] ?? ''}
                    onChangeText={(v) => setQty((prev) => ({ ...prev, [it.id]: v }))}
                    keyboardType="decimal-pad"
                    style={{ minWidth: 80, textAlign: 'right', borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, paddingVertical: 6, paddingHorizontal: 10, color: theme.text, backgroundColor: theme.surfaceAlt }}
                  />
                </Row>
              ) : null}
            </Card>
          );
        })}

        <Card style={{ gap: 6 }}>
          <KeyValue label={t('purchases.subtotal')} value={formatMoney(order.subtotalMinor, currency)} />
          {order.vatMinor > 0 ? <KeyValue label={t('common.vat')} value={formatMoney(order.vatMinor, currency)} /> : null}
          <KeyValue label={t('purchases.total')} value={formatMoney(order.totalMinor, currency)} strong />
        </Card>

        {order.status === 'draft' ? (
          <TextButton title={t('purchases.markOrdered')} icon="send-outline" tone="primary" onPress={() => void (async () => {
            const db = await getDatabase();
            await setPurchaseStatus(db, order.id, 'ordered');
            await load();
          })()} />
        ) : null}
        <TextButton title={t('action.delete')} icon="trash-outline" tone="danger" onPress={remove} />
      </ScrollView>

      {canReceive ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.surface, gap: 8 }}>
          {receiving ? (
            <Row gap={8}>
              <Button compact title={t('action.cancel')} variant="secondary" onPress={() => setReceiving(false)} style={{ flex: 1 }} />
              <Button compact title={t('purchases.confirmReceive')} icon="download-outline" onPress={confirmReceive} loading={busy} disabled={busy} style={{ flex: 2 }} />
            </Row>
          ) : (
            <Button title={t('purchases.receiveStock')} icon="download-outline" onPress={startReceive} />
          )}
        </View>
      ) : null}
    </Screen>
  );
}
