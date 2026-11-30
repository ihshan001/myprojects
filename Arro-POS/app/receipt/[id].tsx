/**
 * Receipt — what the customer gets: an on-screen preview plus Print, PDF and
 * WhatsApp. "New sale" returns straight to the counter.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../../src/db';
import { getSale } from '../../src/db/repositories';
import { useAppStore } from '../../src/state/useAppStore';
import { renderReceiptHtml, renderReceiptText, type ReceiptInput } from '../../src/core/receipt';
import { printHtml, sharePdf, shareViaWhatsApp } from '../../src/lib/printing';
import { formatMoney } from '../../src/core/money';
import { Badge, Button, Card, KeyValue, Row, Screen, TextButton } from '../../src/ui/components';
import { spacing, useTheme } from '../../src/theme';
import type { Sale } from '../../src/core/types';

const ReceiptHtmlPreview = React.lazy(async () => {
  const { WebView } = await import('react-native-webview');
  return {
    default: ({ html }: { html: string }) => (
      <WebView originWhitelist={['*']} source={{ html }} style={{ flex: 1, backgroundColor: '#fff' }} />
    ),
  };
});

export default function ReceiptScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const [sale, setSale] = useState<Sale | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showThermalPreview, setShowThermalPreview] = useState(Platform.OS === 'web');

  const load = useCallback(async () => {
    if (!params.id) return;
    const db = await getDatabase();
    const found = await getSale(db, params.id);
    setSale(found);
  }, [params.id]);

  useEffect(() => { void load(); }, [load]);

  const receiptInput: ReceiptInput | null = useMemo(() => {
    if (!sale || !business) return null;
    return {
      business,
      sale,
      width: business.receiptWidth,
      labels: {
        bill: t('receipt.bill'),
        date: t('common.date'),
        cashier: t('receipt.cashier'),
        customer: t('common.customer'),
        item: t('common.item'),
        qty: t('receipt.qty'),
        rate: t('receipt.rate'),
        amount: t('common.amount'),
        subtotal: t('common.subtotal'),
        discount: t('common.discount'),
        vat: t('common.vat'),
        total: t('common.total'),
        paid: t('common.paid'),
        due: t('common.due'),
        change: t('common.change'),
        thankYou: t('receipt.thankYou'),
        tin: t('receipt.tin'),
        vatNo: t('receipt.vatNo'),
        phone: t('common.phone'),
        invoice: t('common.invoice'),
        estimate: t('sales.statusEstimate'),
        walkIn: t('common.walkIn'),
        credit: t('sales.statusCredit'),
      },
    };
  }, [sale, business, t]);

  const html = useMemo(() => (receiptInput ? renderReceiptHtml(receiptInput) : ''), [receiptInput]);
  const text = useMemo(() => (receiptInput ? renderReceiptText(receiptInput) : ''), [receiptInput]);
  const currency = business?.currency ?? 'LKR';

  const doPrint = async () => {
    if (!receiptInput) return;
    setBusy('print');
    const result = await printHtml(html, receiptInput.width);
    setBusy(null);
    if (!result.ok) setToast(t('receipt.noPrinter'));
  };

  const doPdf = async () => {
    if (!receiptInput || !sale) return;
    setBusy('pdf');
    const result = await sharePdf(html, sale.number, receiptInput.width);
    setBusy(null);
    if (!result.ok) setToast(result.error ?? t('common.error'));
    else setToast(t('receipt.savePdf'));
  };

  const doWhatsApp = async () => {
    if (!sale) return;
    setBusy('wa');
    const result = await shareViaWhatsApp(text, null);
    setBusy(null);
    if (!result.ok) setToast(result.error ?? t('common.error'));
  };

  if (!sale) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.textMuted }}>{t('common.loading')}</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text }}>{t('receipt.title')}</Text>
        <TextButton title={t('action.done')} tone="primary" onPress={() => router.replace('/(tabs)')} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + 140 }}>
        {params.fresh === '1' ? (
          <Card style={{ backgroundColor: theme.successSoft, borderColor: theme.success, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name="checkmark-circle" size={24} color={theme.success} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{t('common.success')}</Text>
              <Text style={{ fontSize: 12, color: theme.textSoft }}>{sale.number} · {formatMoney(sale.totalMinor, currency)}</Text>
            </View>
            <Badge tone={sale.dueMinor > 0 ? 'warning' : 'success'} label={sale.dueMinor > 0 ? t('sales.statusCredit') : t('sales.statusPaid')} />
          </Card>
        ) : null}

        <Card style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>{sale.number}</Text>
            <Text style={{ fontSize: 12, color: theme.textMuted }}>{sale.createdAt.slice(0, 10)}</Text>
          </Row>
          {(sale.items ?? []).map((item) => (
            <KeyValue
              key={item.id}
              label={`${item.qtyMilli / 1000} × ${item.nameSnapshot}`}
              value={formatMoney(item.lineTotalMinor, currency)}
            />
          ))}
          <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 6 }} />
          <KeyValue label={t('common.subtotal')} value={formatMoney(sale.subtotalMinor, currency)} />
          {sale.discountMinor > 0 ? <KeyValue label={t('common.discount')} value={`−${formatMoney(sale.discountMinor, currency)}`} tone="danger" /> : null}
          {sale.vatMinor > 0 ? <KeyValue label={t('common.vat')} value={formatMoney(sale.vatMinor, currency)} /> : null}
          <KeyValue label={t('common.total')} value={formatMoney(sale.totalMinor, currency)} strong />
          {sale.dueMinor > 0 ? <KeyValue label={t('common.due')} value={formatMoney(sale.dueMinor, currency)} tone="danger" /> : null}
        </Card>

        {showThermalPreview ? (
          <Card style={{ padding: 0, overflow: 'hidden', height: 360 }}>
            <ReceiptHtmlPreview html={html} />
          </Card>
        ) : null}

        <TextButton
          title={showThermalPreview ? t('action.close') : t('receipt.viewBill')}
          icon="eye-outline"
          onPress={() => setShowThermalPreview((v) => !v)}
        />

        {/* Returns and voids live on the sale detail screen. Without this link
            that screen was unreachable, so a sold item could never be refunded. */}
        {sale.status !== 'void' && sale.status !== 'returned' ? (
          <TextButton
            title={t('sales.returnOrVoid')}
            icon="arrow-undo-outline"
            onPress={() => router.push(`/sale/${sale.id}`)}
          />
        ) : null}
      </ScrollView>

      {toast ? (
        <View style={{ position: 'absolute', bottom: insets.bottom + 132, left: spacing.lg, right: spacing.lg }}>
          <Card style={{ backgroundColor: theme.warningSoft, borderColor: theme.warning }}>
            <Text style={{ fontSize: 12, color: theme.textSoft }}>{toast}</Text>
          </Card>
        </View>
      ) : null}

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: insets.bottom + spacing.md, backgroundColor: theme.surface, borderTopWidth: 1, borderTopColor: theme.border, gap: 10 }}>
        <Row gap={10}>
          <Button title={t('receipt.print')} icon="print-outline" onPress={doPrint} loading={busy === 'print'} style={{ flex: 1 }} compact />
          <Button title={t('receipt.savePdf')} icon="document-outline" onPress={doPdf} loading={busy === 'pdf'} variant="secondary" style={{ flex: 1 }} compact />
        </Row>
        <Row gap={10}>
          <Button title={t('receipt.share')} icon="logo-whatsapp" onPress={doWhatsApp} loading={busy === 'wa'} variant="success" style={{ flex: 1.4 }} compact />
          <Button title={t('receipt.newSale')} icon="add" onPress={() => router.replace('/(tabs)/bill')} style={{ flex: 1 }} compact />
        </Row>
      </View>
    </Screen>
  );
}
