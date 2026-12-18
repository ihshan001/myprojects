/**
 * Party transfer — settle one party's balance against another's.
 *
 * A customer owes you; you owe a supplier. Instead of the customer handing over
 * cash that you then pass on, the two debts cancel. Both balances fall by the
 * same amount, and nothing pretends cash moved.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listPartyTransfers, transferPartyBalance } from '../src/db/repositories/operations';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

interface Party { id: string; name: string; balanceMinor: number }

export default function PartyTransferScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [customers, setCustomers] = useState<Party[]>([]);
  const [suppliers, setSuppliers] = useState<Party[]>([]);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof listPartyTransfers>>>([]);
  const [fromType, setFromType] = useState<'customer' | 'supplier'>('customer');
  const [fromId, setFromId] = useState<string | null>(null);
  const [toType, setToType] = useState<'customer' | 'supplier'>('supplier');
  const [toId, setToId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setCustomers(await db.all<Party>(
      'SELECT id, name, COALESCE(balance_minor,0) AS balanceMinor FROM customer WHERE business_id = ? AND deleted_at IS NULL ORDER BY name',
      business.id,
    ));
    setSuppliers(await db.all<Party>(
      'SELECT id, name, COALESCE(balance_minor,0) AS balanceMinor FROM supplier WHERE business_id = ? AND deleted_at IS NULL ORDER BY name',
      business.id,
    ));
    setHistory(await listPartyTransfers(db, business.id, 20));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const fromList = fromType === 'customer' ? customers : suppliers;
  const toList = toType === 'customer' ? customers : suppliers;
  const fromParty = fromList.find((p) => p.id === fromId);
  const toParty = toList.find((p) => p.id === toId);
  const amountMinor = parseMoney(amount);

  const submit = async () => {
    if (!business || !fromId || !toId) return;
    if (fromType === toType && fromId === toId) {
      setErr(t('partyTransfer.sameParty'));
      return;
    }
    if (amountMinor <= 0) {
      setErr(t('partyTransfer.badAmount'));
      return;
    }
    await runAction(async () => {
      const db = await getDatabase();
      await transferPartyBalance(db, {
        businessId: business.id, fromType, fromId, toType, toId, amountMinor, note: note.trim() || null,
      });
      setAmount('');
      setNote('');
      setFromId(null);
      setToId(null);
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('partyTransfer.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('partyTransfer.intro')}</Text>

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('partyTransfer.from')}</Text>
          <Row gap={6}>
            <Button compact title={t('partyTransfer.customer')} variant={fromType === 'customer' ? 'primary' : 'ghost'} onPress={() => { setFromType('customer'); setFromId(null); }} />
            <Button compact title={t('partyTransfer.supplier')} variant={fromType === 'supplier' ? 'primary' : 'ghost'} onPress={() => { setFromType('supplier'); setFromId(null); }} />
          </Row>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {fromList.map((p) => (
              <Chip key={p.id} label={`${p.name} · ${formatMoney(p.balanceMinor, currency)}`} selected={fromId === p.id} onPress={() => setFromId(p.id)} />
            ))}
          </Row>

          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('partyTransfer.to')}</Text>
          <Row gap={6}>
            <Button compact title={t('partyTransfer.customer')} variant={toType === 'customer' ? 'primary' : 'ghost'} onPress={() => { setToType('customer'); setToId(null); }} />
            <Button compact title={t('partyTransfer.supplier')} variant={toType === 'supplier' ? 'primary' : 'ghost'} onPress={() => { setToType('supplier'); setToId(null); }} />
          </Row>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {toList.map((p) => (
              <Chip key={p.id} label={`${p.name} · ${formatMoney(p.balanceMinor, currency)}`} selected={toId === p.id} onPress={() => setToId(p.id)} />
            ))}
          </Row>
        </Card>

        <Card style={{ gap: 10 }}>
          <Field label={t('partyTransfer.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
          <Field label={t('partyTransfer.note')} value={note} onChangeText={setNote} placeholder={t('partyTransfer.notePlaceholder')} />
          {fromParty && toParty && amountMinor > 0 ? (
            <Text style={{ fontSize: 12, color: theme.textMuted, lineHeight: 18 }}>
              {t('partyTransfer.preview', {
                from: fromParty.name, fromBefore: formatMoney(fromParty.balanceMinor, currency),
                fromAfter: formatMoney(fromParty.balanceMinor - amountMinor, currency),
                to: toParty.name, toBefore: formatMoney(toParty.balanceMinor, currency),
                toAfter: formatMoney(toParty.balanceMinor - amountMinor, currency),
              })}
            </Text>
          ) : null}
          <Button title={t('partyTransfer.submit')} onPress={() => void submit()} loading={busy} disabled={busy || !fromId || !toId || amountMinor <= 0} />
        </Card>

        {history.length === 0 ? (
          <EmptyState icon="swap-horizontal-outline" title={t('partyTransfer.none')} body={t('partyTransfer.noneBody')} />
        ) : (
          <>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('partyTransfer.history')}</Text>
            {history.map((h) => (
              <Card key={h.id} style={{ gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, color: theme.text, flex: 1 }}>
                    {h.fromName ?? t('partyTransfer.unknown')} → {h.toName ?? t('partyTransfer.unknown')}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{formatMoney(h.amountMinor, currency)}</Text>
                </Row>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>
                  {h.note ? `${h.note} · ` : ''}{h.createdAt.slice(0, 10)}
                </Text>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
