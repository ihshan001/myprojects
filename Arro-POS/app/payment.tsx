/**
 * Payment sheet — Cash / Card / QR / Bank / Credit, split payments, tendered
 * change, and one transactional save (sale + lines + payments + stock + dues).
 */

import React, { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useAppStore } from '../src/state/useAppStore';
import { useCartTotals } from '../src/hooks/useCartTotals';
import { getDatabase } from '../src/db';
import { createSale, holdBill, logActivity } from '../src/db/repositories';
import { formatMoney, parseMoney } from '../src/core/money';
import { roundCashUp } from '../src/core/cart';
import { Badge, Button, Card, IconButton, Row, Screen, TextButton } from '../src/ui/components';
import { radius, spacing, useTheme } from '../src/theme';
import type { PaymentMethod } from '../src/core/types';

import { discountNeedsApproval, requestApproval } from '../src/db/repositories/operations';
import { currentStaffName } from '../src/state/useSession';
/** Sri Lankan cash transactions round to the nearest Rs 5 (500 minor units). */
const CASH_STEP_MINOR = 500;

const METHODS: { key: PaymentMethod; icon: keyof typeof Ionicons.glyphMap; tone: string }[] = [
  { key: 'cash', icon: 'cash-outline', tone: 'success' },
  { key: 'card', icon: 'card-outline', tone: 'info' },
  { key: 'qr', icon: 'qr-code-outline', tone: 'primary' },
  { key: 'bank', icon: 'business-outline', tone: 'info' },
  { key: 'credit', icon: 'time-outline', tone: 'warning' },
];

type MethodLabel = Record<PaymentMethod, string>;

export default function PaymentScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const cart = useAppStore((s) => s.cart);
  const totals = useCartTotals();
  const clearCart = useAppStore((s) => s.clearCart);
  const bumpHome = useAppStore((s) => s.bumpHome);
  const currency = business?.currency ?? 'LKR';
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [tendered, setTendered] = useState('');
  const [splits, setSplits] = useState<{ method: PaymentMethod; amountMinor: number }[]>([]);
  const [showSplit, setShowSplit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cashRounding, setCashRounding] = useState(false);
  const tenderedRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const labels: MethodLabel = {
    cash: t('payment.cash'),
    card: t('payment.card'),
    qr: t('payment.qr'),
    bank: t('payment.bank'),
    credit: t('payment.credit'),
    other: t('payment.other'),
  };

  // The bill total is never altered. For cash, the amount the customer hands
  // over is snapped *up* to the next Rs 5 and the surplus is given as change, so
  // the sale is always fully paid and the till never falls short.
  const grandTotal = totals.totalMinor;
  const cashDue = cashRounding ? roundCashUp(grandTotal, CASH_STEP_MINOR) : grandTotal;
  const roundingMinor = cashDue - grandTotal;

  const tenderMinor = parseMoney(tendered);
  const splitTotal = splits.reduce((s, p) => s + p.amountMinor, 0);
  const alreadyPaid = splitTotal;
  const remaining = Math.max(0, grandTotal - alreadyPaid);

  // Change is measured against what the customer actually owes, not the rounded
  // figure — otherwise the drawer ends up a few rupees over or short every day.
  const cashInHand = showSplit ? splitTotal : method === 'cash' ? tenderMinor : 0;
  const change = Math.max(0, cashInHand - grandTotal);

  const save = async () => {
    if (!business) { setError(t('error.noBusiness')); return; }
    if (cart.lines.length === 0) { router.back(); return; }
    if (method === 'credit' && !cart.customerId) {
      setError(t('payment.creditNeedsCustomer'));
      router.push('/customer-picker');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const db = await getDatabase();
      let payments: { method: PaymentMethod; amountMinor: number; tenderedMinor?: number }[] = [];
      if (showSplit && splits.length > 0) {
        payments = splits.map((s) => ({ method: s.method, amountMinor: s.amountMinor }));
        const left = grandTotal - payments.reduce((s, p) => s + p.amountMinor, 0);
        if (left > 0) payments.push({ method: 'credit', amountMinor: left });
      } else if (method === 'credit') {
        payments = [];
      } else if (method === 'cash') {
        // Never record more than the bill: a rounded-up cash amount is still a
        // full settlement, and the few rupees of difference must not become a
        // phantom credit balance on the customer or an overpaid bill.
        const handed = tenderMinor > 0 ? tenderMinor : cashDue;
        const paid = Math.min(grandTotal, Math.max(handed, grandTotal));
        payments = [{ method: 'cash', amountMinor: paid, tenderedMinor: handed }];
      } else {
        payments = [{ method, amountMinor: grandTotal }];
      }
      // A discount above the shop's threshold needs the owner's sign-off.
      // This is the only place a discount becomes real, so it is the right
      // place to stop: raising the request and refusing the sale together
      // means a cashier cannot quietly under-ring a bill.
      const subtotal = cart.lines.reduce(
        (sum, l) => sum + Math.round((l.unitPriceMinor * l.qtyMilli) / 1000), 0,
      );
      if (await discountNeedsApproval(db, cart.billDiscountMinor, subtotal)) {
        await requestApproval(db, {
          businessId: business.id,
          kind: 'discount',
          amountMinor: cart.billDiscountMinor,
          summary: `${formatMoney(cart.billDiscountMinor, currency)} discount needs approval`,
          requestedBy: 'Counter',
        });
        setError(t('payment.discountNeedsApproval'));
        setSaving(false);
        return;
      }

      const sale = await createSale(db, {
        businessId: business.id,
        customerId: cart.customerId,
        lines: cart.lines,
        billDiscountMinor: cart.billDiscountMinor,
        chargeMinor: cart.chargeMinor,
        note: cart.note,
        staffName: currentStaffName(),
        payments,
      });
      await logActivity(db, business.id, 'sale_created', `${sale.number} · ${formatMoney(sale.totalMinor, currency)}`);
      clearCart();
      bumpHome();
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace(`/receipt/${sale.id}?fresh=1`);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const hold = async () => {
    if (!business || cart.lines.length === 0) return;
    const db = await getDatabase();
    await holdBill(db, business.id, cart.customerName ?? `Bill ${new Date().toLocaleTimeString()}`, JSON.stringify(cart));
    clearCart();
    router.replace('/(tabs)/bill');
  };

  const quickAmounts = useMemo(() => {
    const base = grandTotal;
    const set = new Set<number>([base]);
    [100, 500, 1000, 2000, 5000].forEach((n) => {
      const v = Math.ceil(base / (n * 100)) * n * 100;
      if (v >= base) set.add(v);
    });
    return [...set].sort((a, b) => a - b).slice(0, 4);
  }, [grandTotal]);

  if (!business) return null;

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Row style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 21, fontWeight: '900', color: theme.text }}>{t('payment.title')}</Text>
          <IconButton icon="close" onPress={() => router.back()} />
        </Row>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Card style={{ alignItems: 'center', gap: 6, paddingVertical: spacing.xl }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, letterSpacing: 0.8 }}>{t('common.total')}</Text>
            <Text style={{ fontSize: 40, fontWeight: '900', color: theme.text, fontVariant: ['tabular-nums'], letterSpacing: -1 }}>
              {formatMoney(grandTotal, currency)}
            </Text>
            <Badge tone="primary" label={`${totals.itemCount} ${t('common.items')}`} />
            {cart.customerName ? <Badge tone="info" icon="person" label={cart.customerName} /> : null}
          </Card>

          {!showSplit ? (
            <>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('payment.method')}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {METHODS.map((m) => {
                  const selected = method === m.key;
                  const tint = m.tone === 'success' ? theme.success : m.tone === 'info' ? theme.info
                    : m.tone === 'primary' ? theme.primary : theme.warning;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => {
                        setMethod(m.key);
                        if (m.key !== 'cash') setTendered('');
                        if (Platform.OS !== 'web') void Haptics.selectionAsync();
                      }}
                      style={{
                        flexGrow: 1, flexBasis: '30%', minHeight: 86, borderRadius: radius.lg, borderWidth: 1.5,
                        borderColor: selected ? tint : theme.border, backgroundColor: selected ? (m.tone === 'success' ? theme.successSoft : m.tone === 'info' ? theme.infoSoft : m.tone === 'warning' ? theme.warningSoft : theme.primarySoft) : theme.surface,
                        padding: 12, gap: 6, alignItems: 'flex-start', justifyContent: 'center',
                      }}
                    >
                      <Ionicons name={m.icon} size={22} color={selected ? tint : theme.textMuted} />
                      <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? theme.text : theme.textSoft }} numberOfLines={2}>
                        {labels[m.key]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {method === 'cash' ? (
                <Card style={{ gap: 10 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('payment.tendered')}</Text>
                  <TextInput
                    ref={tenderedRef}
                    value={tendered}
                    onChangeText={setTendered}
                    keyboardType="decimal-pad"
                    placeholder={formatMoney(grandTotal, currency, { hideSymbol: true })}
                    placeholderTextColor={theme.textMuted}
                    style={{ fontSize: 28, fontWeight: '900', color: theme.text, textAlign: 'center', borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, paddingVertical: 12, backgroundColor: theme.surfaceAlt, fontVariant: ['tabular-nums'] }}
                  />
                  <Row gap={8} style={{ justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: theme.textMuted }}>
                      {t('payment.roundedTotal')}
                    </Text>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft, fontVariant: ['tabular-nums'] }}>
                      {formatMoney(cashDue, currency)}
                      {roundingMinor !== 0 ? `  (${roundingMinor > 0 ? '+' : '−'}${formatMoney(Math.abs(roundingMinor), currency, { compact: true })})` : ''}
                    </Text>
                  </Row>
                  <Pressable
                    onPress={() => setCashRounding((v) => !v)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}
                  >
                    <Ionicons
                      name={cashRounding ? 'checkbox' : 'square-outline'}
                      size={18}
                      color={cashRounding ? theme.primary : theme.textMuted}
                    />
                    <Text style={{ fontSize: 12, color: theme.textSoft }}>{t('payment.roundCash')}</Text>
                  </Pressable>
                  <Row gap={8}>
                    {quickAmounts.map((amt) => (
                      <Pressable key={amt} onPress={() => setTendered((amt / 100).toString())} style={{ flex: 1, backgroundColor: theme.surfaceAlt, borderRadius: radius.md, paddingVertical: 9, alignItems: 'center', borderWidth: 1, borderColor: theme.border }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>
                          {formatMoney(amt, currency, { compact: true })}
                        </Text>
                      </Pressable>
                    ))}
                  </Row>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <TextButton title={t('payment.exact')} tone="primary" onPress={() => setTendered((cashDue / 100).toString())} />
                    <Row gap={6}>
                      <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('payment.change')}</Text>
                      <Text style={{ fontSize: 19, fontWeight: '800', color: change > 0 ? theme.success : theme.textMuted, fontVariant: ['tabular-nums'] }}>
                        {formatMoney(change, currency)}
                      </Text>
                    </Row>
                  </Row>
                </Card>
              ) : null}

              {method === 'credit' ? (
                <Card style={{ gap: 8, backgroundColor: theme.warningSoft, borderColor: theme.warning }}>
                  <Row gap={8}>
                    <Ionicons name="information-circle" size={18} color={theme.warning} />
                    <Text style={{ fontSize: 13, color: theme.textSoft, flex: 1 }}>{t('payment.creditNeedsCustomer')}</Text>
                  </Row>
                  <Button compact title={cart.customerName ? t('billing.changeCustomer') : t('payment.selectCustomer')} variant="secondary" icon="person-add-outline" onPress={() => router.push('/customer-picker')} />
                </Card>
              ) : null}

              <TextButton title={t('payment.split')} icon="git-branch-outline" onPress={() => setShowSplit(true)} />
            </>
          ) : (
            <Card style={{ gap: spacing.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{t('payment.split')}</Text>
                <TextButton title={t('action.cancel')} onPress={() => { setShowSplit(false); setSplits([]); }} />
              </Row>
              {splits.map((s, idx) => (
                <Row key={`${s.method}-${idx}`} style={{ justifyContent: 'space-between' }}>
                  <Badge tone="info" label={labels[s.method]} />
                  <Row gap={8}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{formatMoney(s.amountMinor, currency)}</Text>
                    <IconButton icon="close-circle" size={16} onPress={() => setSplits((prev) => prev.filter((_, i) => i !== idx))} />
                  </Row>
                </Row>
              ))}
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('payment.remaining')}</Text>
                <Text style={{ fontSize: 17, fontWeight: '800', color: remaining > 0 ? theme.danger : theme.success }}>{formatMoney(remaining, currency)}</Text>
              </Row>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {(['cash', 'card', 'qr', 'bank', 'credit'] as PaymentMethod[]).map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => setSplits((prev) => [...prev, { method: m, amountMinor: remaining }])}
                    disabled={remaining <= 0}
                    style={{ paddingVertical: 9, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surfaceAlt, opacity: remaining > 0 ? 1 : 0.4 }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{labels[m]}</Text>
                  </Pressable>
                ))}
              </View>
            </Card>
          )}

          {error ? <Text style={{ color: theme.danger, fontSize: 13 }}>{error}</Text> : null}
        </ScrollView>

        <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.surface, gap: 10 }}>
          {showSplit ? (
            <Button
              title={`${t('payment.complete')} · ${formatMoney(grandTotal - splitTotal > 0 ? splitTotal : grandTotal, currency)}`}
              onPress={save}
              loading={saving}
              disabled={saving || splitTotal <= 0}
            />
          ) : (
            <Button
              title={method === 'credit'
                ? `${t('payment.saveSale')} · ${formatMoney(grandTotal, currency)}`
                : `${t('payment.complete')} · ${formatMoney(grandTotal, currency)}`}
              onPress={save}
              loading={saving}
              disabled={saving}
              variant={method === 'credit' ? 'secondary' : 'success'}
            />
          )}
          <Row gap={10}>
            <Button compact title={t('action.hold')} variant="secondary" icon="pause" onPress={hold} style={{ flex: 1 }} />
            <Button compact title={t('action.back')} variant="secondary" onPress={() => router.back()} style={{ flex: 1 }} />
          </Row>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
