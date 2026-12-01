/**
 * Bank reconciliation — line the statement up against the books.
 *
 * The screen shows the gap prominently rather than hiding it behind a "done"
 * state. A reconciliation that cannot say "these two do not agree, by this
 * much" is not doing the job.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  listCashAccounts, listStatementLines, matchStatementLine, reconciliationGap,
  unmatchStatementLine, type CashAccount, type StatementLine,
} from '../src/db/repositories/operations';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function BankRecScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [accounts, setAccounts] = useState<CashAccount[]>([]);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [lines, setLines] = useState<StatementLine[]>([]);
  const [gap, setGap] = useState({ statementMinor: 0, bookMinor: 0, gapMinor: 0, unmatched: 0 });
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    const accs = await listCashAccounts(db, business.id);
    setAccounts(accs);
    const active = accountId ?? accs[0]?.id ?? null;
    if (active !== accountId) setAccountId(active);
    if (active) {
      setLines(await listStatementLines(db, business.id, active));
      setGap(await reconciliationGap(db, business.id, active));
    }
  }, [business, accountId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const addLine = async () => {
    if (!business || !accountId) return;
    const value = Math.round(Number(amount.replace(/,/g, '')) * 100);
    if (!Number.isFinite(value) || value <= 0) {
      setErr(t('bankRec.badAmount'));
      return;
    }
    await runAction(async () => {
      const db = await getDatabase();
      await matchStatementLine(db, {
        businessId: business.id,
        accountId,
        onDate: new Date().toISOString().slice(0, 10),
        description: desc.trim() || null,
        amountMinor: direction === 'in' ? value : -value,
      });
      setDesc('');
      setAmount('');
      await load();
    }, { setBusy, onError: setErr });
  };

  const pick = async (id: string) => {
    if (id === accountId) return;
    setAccountId(id);
    if (!business) return;
    const db = await getDatabase();
    setLines(await listStatementLines(db, business.id, id));
    setGap(await reconciliationGap(db, business.id, id));
  };

  const unmatch = async (lineId: string) => {
    await runAction(async () => {
      const db = await getDatabase();
      await unmatchStatementLine(db, lineId);
      await load();
    }, { setBusy, onError: setErr });
  };

  const balanced = gap.gapMinor === 0 && lines.length > 0;

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('bankRec.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        {accounts.length === 0 ? (
          <EmptyState icon="wallet-outline" title={t('bankRec.noAccount')} body={t('bankRec.noAccountBody')} />
        ) : (
          <>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {accounts.map((a) => (
                <Chip key={a.id} label={a.name} selected={accountId === a.id} onPress={() => void pick(a.id)} />
              ))}
            </Row>

            <Card style={{ gap: 8 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('bankRec.statement')}</Text>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{formatMoney(gap.statementMinor, currency)}</Text>
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('bankRec.books')}</Text>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{formatMoney(gap.bookMinor, currency)}</Text>
              </Row>
              <Row style={{ justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{t('bankRec.gap')}</Text>
                <Text style={{ fontSize: 16, fontWeight: '900', color: gap.gapMinor === 0 ? theme.success : theme.danger }}>
                  {formatMoney(gap.gapMinor, currency)}
                </Text>
              </Row>
              {balanced ? (
                <Badge tone="success" label={t('bankRec.agrees')} />
              ) : (
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('bankRec.gapBody')}</Text>
              )}
            </Card>

            <Card style={{ gap: 10 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('bankRec.addLine')}</Text>
              <Row gap={6}>
                <Button compact title={t('cash.moneyIn')} variant={direction === 'in' ? 'primary' : 'ghost'} onPress={() => setDirection('in')} />
                <Button compact title={t('cash.moneyOut')} variant={direction === 'out' ? 'primary' : 'ghost'} onPress={() => setDirection('out')} />
              </Row>
              <Field label={t('bankRec.description')} value={desc} onChangeText={setDesc} placeholder={t('bankRec.descPlaceholder')} />
              <Field label={t('bankRec.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
              <Button title={t('bankRec.add')} onPress={() => void addLine()} loading={busy} disabled={busy || !amount.trim()} />
            </Card>

            {lines.length === 0 ? (
              <EmptyState icon="git-compare-outline" title={t('bankRec.noLines')} body={t('bankRec.noLinesBody')} />
            ) : lines.map((l) => (
              <Card key={l.id} style={{ gap: 6 }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, color: theme.text }}>{l.description ?? t('bankRec.untitled')}</Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted }}>{l.onDate}</Text>
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: l.amountMinor >= 0 ? theme.success : theme.danger }}>
                    {formatMoney(l.amountMinor, currency)}
                  </Text>
                </Row>
                {l.matchedMovementId ? (
                  <Badge tone="success" label={t('bankRec.matched')} />
                ) : (
                  <Row gap={8} style={{ alignItems: 'center' }}>
                    <Badge tone="warning" label={t('bankRec.unmatched')} />
                    <Text style={{ fontSize: 11, color: theme.textMuted, flex: 1 }}>{t('bankRec.unmatchedBody')}</Text>
                  </Row>
                )}
                {l.matchedMovementId ? (
                  <Button compact variant="ghost" title={t('bankRec.unmatch')} onPress={() => void unmatch(l.id)} disabled={busy} />
                ) : null}
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
