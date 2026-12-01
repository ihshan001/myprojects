/** Sale detail — line items, payments, and actions: reprint, return, void. */

import React, { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../../src/db';
import { createReturn, getSale, voidSale } from '../../src/db/repositories';
import { formatMoney } from '../../src/core/money';
import { useAppStore } from '../../src/state/useAppStore';
import { Badge, Button, Card, ErrorBanner, Field, IconButton, KeyValue, Row, Screen, SectionTitle } from '../../src/ui/components';
import { spacing, useTheme } from '../../src/theme';
import { formatDateTime } from '../../src/lib/format';
import type { Sale } from '../../src/core/types';

import { permissionDenied, runAction } from '../../src/lib/runAction';
import { useSession } from '../../src/state/useSession';
import { listStaffPermissions } from '../../src/db/repositories/operations';
export default function SaleDetail() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const bumpHome = useAppStore((s) => s.bumpHome);
  const currency = business?.currency ?? 'LKR';
  const [sale, setSale] = useState<Sale | null>(null);
  const [returnQty, setReturnQty] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const db = await getDatabase();
    setSale(await getSale(db, id));
  }, [id]);

  React.useEffect(() => { void load(); }, [load]);

  const doReturn = async () => {
    if (!sale) return;
    const items = Object.entries(returnQty)
      .map(([saleItemId, v]) => ({ saleItemId, qtyMilli: Math.round(Number(v.replace(/[^\d.]/g, '')) * 1000) || 0 }))
      .filter((i) => i.qtyMilli > 0);
    if (items.length === 0) return;
    await runAction(async () => {
      const db = await getDatabase();
      await createReturn(db, { saleId: sale.id, items, reason: t('sales.returnReason') });
      setReturnQty({});
      bumpHome();
      await load();
    }, { setBusy, onError: setErr });
  };

  const doVoid = () => {
    const run = async () => {
      await runAction(async () => {
        // Voiding is the most abusable action in a POS: it removes a sale from
        // the day's takings. If someone is signed in, it needs the grant.
        const signedIn = useSession.getState().staff;
        if (signedIn) {
          const db0 = await getDatabase();
          const grants = await listStaffPermissions(db0, signedIn.id);
          if (permissionDenied(grants, 'void_sale', true)) {
            setErr(t('staffPermissions.noPermission'));
            return;
          }
        }
        const db = await getDatabase();
        await voidSale(db, sale!.id, t('sales.voidReasonDefault'));
        bumpHome();
        await load();
      }, { setBusy, onError: setErr });
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(t('sales.voidConfirm'))) void run();
      return;
    }
    Alert.alert(t('sales.void'), t('sales.voidConfirm'), [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('sales.void'), style: 'destructive', onPress: () => void run() },
    ]);
  };

  if (!sale) {
    return <Screen><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: theme.textMuted }}>{t('common.loading')}</Text></View></Screen>;
  }

  const canVoid = sale.status !== 'void' && sale.status !== 'returned';
  const canReturn = sale.status !== 'void' && sale.status !== 'returned' && (sale.items?.length ?? 0) > 0;

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{sale.number}</Text>
        <Badge tone={sale.status === 'paid' ? 'success' : sale.status === 'credit' ? 'warning' : sale.status === 'void' ? 'danger' : 'info'} label={sale.status.toUpperCase()} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 4 }}>
          <KeyValue label={t('common.date')} value={formatDateTime(sale.createdAt)} />
          <KeyValue label={t('common.customer')} value={sale.customerName ?? t('common.walkIn')} />
          <KeyValue label={t('receipt.cashier')} value={sale.staffName ?? '—'} />
        </Card>

        <SectionTitle title={t('common.items')} icon="list-outline" />
        <Card style={{ gap: 4 }}>
          {(sale.items ?? []).map((item) => (
            <KeyValue
              key={item.id}
              label={`${item.qtyMilli / 1000} × ${item.nameSnapshot}`}
              value={formatMoney(item.lineTotalMinor, currency)}
            />
          ))}
        </Card>

        <Card style={{ gap: 4 }}>
          <KeyValue label={t('common.subtotal')} value={formatMoney(sale.subtotalMinor, currency)} />
          {sale.discountMinor > 0 ? <KeyValue label={t('common.discount')} value={`−${formatMoney(sale.discountMinor, currency)}`} tone="danger" /> : null}
          {sale.vatMinor > 0 ? <KeyValue label={t('common.vat')} value={formatMoney(sale.vatMinor, currency)} /> : null}
          <KeyValue label={t('common.total')} value={formatMoney(sale.totalMinor, currency)} strong />
          <KeyValue label={t('common.paid')} value={formatMoney(sale.paidMinor, currency)} tone="success" />
          {sale.dueMinor > 0 ? <KeyValue label={t('common.due')} value={formatMoney(sale.dueMinor, currency)} tone="danger" /> : null}
        </Card>

        {canReturn ? (
          <>
            <SectionTitle title={t('sales.return')} icon="arrow-undo-outline" />
            <Card style={{ gap: 10 }}>
              {(sale.items ?? []).map((item) => (
                <Row key={item.id} gap={10} style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, color: theme.text, flex: 1 }} numberOfLines={1}>{item.nameSnapshot}</Text>
                  <View style={{ width: 96 }}>
                    <Field
                      placeholder={`0 / ${item.qtyMilli / 1000}`}
                      keyboardType="decimal-pad"
                      value={returnQty[item.id] ?? ''}
                      onChangeText={(v) => setReturnQty((prev) => ({ ...prev, [item.id]: v }))}
                      style={{ minHeight: 40 }}
                    />
                  </View>
                </Row>
              ))}
              <Button compact title={t('sales.return')} onPress={doReturn} loading={busy} disabled={busy} icon="arrow-undo-outline" />
            </Card>
          </>
        ) : null}

        <Row gap={10}>
          <Button compact title={t('receipt.reprint')} variant="secondary" icon="print-outline" onPress={() => router.push(`/receipt/${sale.id}`)} style={{ flex: 1 }} />
          {canVoid ? <Button compact title={t('sales.void')} variant="danger" icon="close-circle-outline" onPress={doVoid} style={{ flex: 1 }} /> : null}
        </Row>
      </ScrollView>
    </Screen>
  );
}
