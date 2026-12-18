/**
 * Cash & bank — what is in the till, what is in the bank, and every movement
 * between them.
 *
 * Balances are derived from movements, never stored, so a deleted or reversed
 * movement immediately shows the truth instead of leaving a stale number.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  listCashAccounts, listCashMovements, recordCashMovement, saveCashAccount, transferCash,
  type CashAccount, type CashMovement,
} from '../src/db/repositories/operations';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function CashBankScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [accounts, setAccounts] = useState<CashAccount[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // new account
  const [newName, setNewName] = useState('');
  // movement
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  // transfer
  const [toId, setToId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setAccounts(await listCashAccounts(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const openAccount = async (id: string) => {
    if (open === id) { setOpen(null); return; }
    setOpen(id);
    const db = await getDatabase();
    setMovements(await listCashMovements(db, id));
  };

  const addAccount = async () => {
    if (!business || !newName.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveCashAccount(db, { businessId: business.id, name: newName.trim() });
      setNewName('');
      await load();
    }, { setBusy, onError: setErr });
  };

  const move = async (accountId: string, direction: 'in' | 'out') => {
    const minor = parseMoney(amount);
    if (minor <= 0) { setErr(t('cash.amountRequired')); return; }
    await runAction(async () => {
      const db = await getDatabase();
      await recordCashMovement(db, {
        businessId: business!.id, accountId, direction, amountMinor: minor,
        reason: reason.trim() || null,
      });
      setAmount(''); setReason('');
      await load();
      setMovements(await listCashMovements(db, accountId));
    }, { setBusy, onError: setErr });
  };

  const doTransfer = async (fromId: string) => {
    if (!toId) { setErr(t('cash.pickTarget')); return; }
    const minor = parseMoney(amount);
    if (minor <= 0) { setErr(t('cash.amountRequired')); return; }
    await runAction(async () => {
      const db = await getDatabase();
      await transferCash(db, {
        businessId: business!.id, fromAccountId: fromId, toAccountId: toId,
        amountMinor: minor, reason: reason.trim() || t('cash.transfer'),
      });
      setAmount(''); setReason(''); setToId(null);
      await load();
    }, { setBusy, onError: setErr });
  };

  const total = accounts.reduce((s, a) => s + a.balanceMinor, 0);

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('cash.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Card style={{ gap: 4 }}>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('cash.total')}</Text>
          <Text style={{ fontSize: 26, fontWeight: '900', color: theme.text }}>{formatMoney(total, currency)}</Text>
        </Card>

        {accounts.length === 0 ? (
          <EmptyState icon="wallet-outline" title={t('cash.none')} body={t('cash.noneBody')} />
        ) : accounts.map((a) => (
          <Card key={a.id} style={{ gap: 10 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{a.name}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{t(`cash.kind.${a.kind}`)}</Text>
              </View>
              <Text style={{ fontSize: 17, fontWeight: '800', color: a.balanceMinor < 0 ? theme.danger : theme.text }}>
                {formatMoney(a.balanceMinor, currency)}
              </Text>
            </Row>

            {open === a.id ? (
              <View style={{ gap: 8 }}>
                <Field label={t('cash.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
                <Field label={t('cash.reason')} value={reason} onChangeText={setReason} hint={t('cash.reasonHint')} />

                <Row gap={8}>
                  <View style={{ flex: 1 }}><Button compact title={t('cash.moneyIn')} onPress={() => void move(a.id, 'in')} disabled={busy} /></View>
                  <View style={{ flex: 1 }}><Button compact title={t('cash.moneyOut')} variant="secondary" onPress={() => void move(a.id, 'out')} disabled={busy} /></View>
                </Row>

                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('cash.transferTo')}</Text>
                <Row gap={6} style={{ flexWrap: 'wrap' }}>
                  {accounts.filter((x) => x.id !== a.id).map((x) => (
                    <View key={x.id}>
                      <Button
                        compact
                        title={x.name}
                        variant={toId === x.id ? 'primary' : 'ghost'}
                        onPress={() => setToId(toId === x.id ? null : x.id)}
                      />
                    </View>
                  ))}
                </Row>
                {toId ? <Button compact title={t('cash.transfer')} onPress={() => void doTransfer(a.id)} disabled={busy} /> : null}

                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft, marginTop: 4 }}>{t('cash.recent')}</Text>
                {movements.length === 0 ? (
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('cash.noMovements')}</Text>
                ) : movements.slice(0, 8).map((m) => (
                  <Row key={m.id} style={{ justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: theme.textSoft, flex: 1 }} numberOfLines={1}>
                      {m.createdAt.slice(0, 10)} · {m.reason ?? t(`cash.kind.${a.kind}`)}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: m.direction === 'in' ? theme.success : theme.danger }}>
                      {m.direction === 'in' ? '+' : '−'}{formatMoney(m.amountMinor, currency)}
                    </Text>
                  </Row>
                ))}
              </View>
            ) : (
              <Button compact variant="secondary" title={t('cash.manage')} onPress={() => void openAccount(a.id)} />
            )}
          </Card>
        ))}

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('cash.addAccount')}</Text>
          <Field label={t('cash.accountName')} value={newName} onChangeText={setNewName} placeholder={t('cash.accountPlaceholder')} />
          <Button title={t('cash.create')} onPress={() => void addAccount()} disabled={busy || !newName.trim()} />
        </Card>

        <Row gap={8}>
          <Badge tone="info" label={t('cash.derivedNote')} />
        </Row>
      </ScrollView>
    </Screen>
  );
}
