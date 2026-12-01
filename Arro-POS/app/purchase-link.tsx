/**
 * Send a purchase order to a supplier.
 *
 * There is no server to host an order page, so this builds the order as plain
 * text and hands it to whatever the phone can share with: WhatsApp, SMS, email.
 * The supplier gets the same information a link would have carried, without
 * anyone pretending a web page exists.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Share } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { getPurchaseItems, listPurchaseOrders } from '../src/db/repositories/procurement';
import type { PurchaseOrder } from '../src/core/types';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, EmptyState, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function PurchaseLinkScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [preview, setPreview] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setOrders(await listPurchaseOrders(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  /** The exact text the supplier receives. Shown before sending, not after. */
  const buildText = async (order: PurchaseOrder): Promise<string> => {
    const db = await getDatabase();
    const items = await getPurchaseItems(db, order.id);
    const lines = items.map(
      (i) => `• ${i.name}  ${(i.qtyMilli / 1000).toFixed(2)} × ${formatMoney(i.unitCostMinor, currency)}`,
    );
    return [
      `${business?.name ?? ''}`,
      t('purchaseLink.orderNo', { number: order.number }),
      '',
      ...lines,
      '',
      `${t('purchaseLink.total')}: ${formatMoney(order.totalMinor, currency)}`,
      '',
      t('purchaseLink.ask'),
    ].join('\n');
  };

  const show = async (order: PurchaseOrder) => {
    setPreview(await buildText(order));
  };

  const send = async (order: PurchaseOrder) => {
    try {
      const message = await buildText(order);
      setPreview(message);
      await Share.share({ message, title: t('purchaseLink.shareTitle', { number: order.number }) });
    } catch (e) {
      // A cancelled share sheet rejects on Android; that is not an error worth
      // showing, but a genuine failure is.
      const msg = e instanceof Error ? e.message : '';
      if (!/cancel/i.test(msg)) setErr(t('purchaseLink.shareFailed'));
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('purchaseLink.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('purchaseLink.intro')}</Text>

        {orders.length === 0 ? (
          <EmptyState icon="receipt-outline" title={t('purchaseLink.none')} body={t('purchaseLink.noneBody')} />
        ) : orders.map((o) => (
          <Card key={o.id} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{o.number}</Text>
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{formatMoney(o.totalMinor, currency)}</Text>
            </Row>
            <Badge tone={o.status === 'received' ? 'success' : o.status === 'cancelled' ? 'danger' : 'info'} label={t(`purchaseLink.status.${o.status}`, o.status)} />
            <Row gap={8}>
              <View style={{ flex: 1 }}><Button compact variant="ghost" title={t('purchaseLink.preview')} onPress={() => void show(o)} /></View>
              <View style={{ flex: 1 }}><Button compact title={t('purchaseLink.send')} onPress={() => void send(o)} /></View>
            </Row>
          </Card>
        ))}

        {preview ? (
          <Card style={{ gap: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('purchaseLink.whatTheyGet')}</Text>
            <Text style={{ fontSize: 12, lineHeight: 18, color: theme.text, fontFamily: 'monospace' }}>{preview}</Text>
          </Card>
        ) : null}

        <Card style={{ gap: 4 }}>
          <Text style={{ fontSize: 11, lineHeight: 17, color: theme.textMuted }}>{t('purchaseLink.noLink')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
