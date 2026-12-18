/** Dues — a focused list of everyone who owes money, with ageing and reminders. */

import { useCallback, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { agingBuckets, customerDues, recordCustomerPayment } from '../src/db/repositories';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { daysBetween, whatsappNumber } from '../src/lib/format';

import { runAction } from '../src/lib/runAction';
type DueRow = Awaited<ReturnType<typeof customerDues>>[number];

export default function DuesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';
  const [rows, setRows] = useState<DueRow[]>([]);
  const [aging, setAging] = useState({ current: 0, d1_7: 0, d8_30: 0, d30plus: 0 });
  const [paying, setPaying] = useState<DueRow | null>(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setRows(await customerDues(db, business.id));
    setAging(await agingBuckets(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const total = rows.reduce((s, r) => s + r.balanceMinor, 0);

  const remind = async (row: DueRow) => {
    const message = t('customers.reminderMessage', {
      name: row.name,
      amount: formatMoney(row.balanceMinor, currency, { hideSymbol: true }),
      shop: business?.name ?? 'Arro POS',
    });
    const number = whatsappNumber(row.phone);
    await Linking.openURL(number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`);
  };

  const save = async () => {
    if (!business || !paying) return;
    const minor = parseMoney(amount);
    if (minor <= 0) return;
    await runAction(async () => {
      const db = await getDatabase();
      await recordCustomerPayment(db, { businessId: business.id, customerId: paying.id, amountMinor: minor, method: 'cash' });
      setPaying(null);
      setAmount('');
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('dues.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + 40 }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ backgroundColor: theme.warningSoft, borderColor: theme.warning, gap: 4 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('dues.total')}</Text>
          <Text style={{ fontSize: 32, fontWeight: '900', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(total, currency)}</Text>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('dues.customers')}: {rows.length}</Text>
        </Card>

        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          <Badge tone="neutral" label={`${t('dues.agingCurrent')}: ${formatMoney(aging.current, currency, { compact: true })}`} />
          <Badge tone="info" label={`${t('dues.aging1to7')}: ${formatMoney(aging.d1_7, currency, { compact: true })}`} />
          <Badge tone="warning" label={`${t('dues.aging8to30')}: ${formatMoney(aging.d8_30, currency, { compact: true })}`} />
          <Badge tone="danger" label={`${t('dues.aging30plus')}: ${formatMoney(aging.d30plus, currency, { compact: true })}`} />
        </Row>

        {rows.length === 0 ? <EmptyState icon="happy-outline" title={t('dues.empty')} /> : null}

        {rows.map((row) => {
          const days = row.lastSaleAt ? daysBetween(row.lastSaleAt) : 0;
          return (
            <Card key={row.id} style={{ gap: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>{row.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {t('customers.bills', { count: row.openBills })}
                    {row.lastSaleAt ? ` · ${t('customers.lastBill')} ${t('common.today').toLowerCase() === 'today' ? '' : ''}${days}d` : ''}
                  </Text>
                </View>
                <Text style={{ fontSize: 17, fontWeight: '800', color: theme.danger, fontVariant: ['tabular-nums'] }}>{formatMoney(row.balanceMinor, currency)}</Text>
              </Row>
              <Row gap={8} style={{ justifyContent: 'flex-end' }}>
                <PressablePill icon="logo-whatsapp" label={t('customers.reminder')} onPress={() => remind(row)} tone="success" />
                <PressablePill icon="cash-outline" label={t('action.settle')} onPress={() => { setPaying(row); setAmount((row.balanceMinor / 100).toString()); }} tone="primary" />
                <PressablePill icon="document-text-outline" label={t('customers.statement')} onPress={() => router.push(`/customer/${row.id}`)} tone="muted" />
              </Row>
            </Card>
          );
        })}
      </ScrollView>

      {paying ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: theme.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, gap: 12, borderWidth: 1, borderColor: theme.border }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>{paying.name}</Text>
            <IconButton icon="close" onPress={() => setPaying(null)} />
          </Row>
          <Field label={t('customers.paymentAmount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" autoFocus />
          <Row gap={10}>
            <Button compact title={t('action.cancel')} variant="secondary" onPress={() => setPaying(null)} style={{ flex: 1 }} />
            <Button compact title={t('action.save')} onPress={save} loading={busy} disabled={busy} style={{ flex: 2 }} />
          </Row>
        </View>
      ) : null}
    </Screen>
  );
}

function PressablePill({ icon, label, onPress, tone }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; tone: 'success' | 'primary' | 'muted' }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Badge tone={tone === 'muted' ? 'neutral' : tone} icon={icon} label={label} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} onStartShouldSetResponder={() => true} onResponderRelease={onPress} />
    </View>
  );
}
