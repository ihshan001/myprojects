/**
 * Accounting — the three working papers a small shop actually needs:
 * a simple journal, profit & loss for a period, and fixed-asset depreciation.
 */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  listAssets, listJournal, saveAsset, saveJournalEntry, straightLineDepreciation,
} from '../src/db/repositories/backoffice';
import { daySummary } from '../src/db/repositories';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, KeyValue, Row, Screen, SectionTitle } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Asset, JournalEntry } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
type Tab = 'pnl' | 'journal' | 'assets';
const TABS: Tab[] = ['pnl', 'journal', 'assets'];

export default function AccountingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [tab, setTab] = useState<Tab>('pnl');
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [summary, setSummary] = useState<{
    salesCount: number; revenueMinor: number; collectedMinor: number;
    creditGivenMinor: number; expenseMinor: number;
  } | null>(null);

  const [memo, setMemo] = useState('');
  const [debit, setDebit] = useState('');
  const [credit, setCredit] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetCost, setAssetCost] = useState('');
  const [assetLife, setAssetLife] = useState('60');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const from = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }, []);
  const to = useMemo(() => new Date().toISOString(), []);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setJournal(await listJournal(db, business.id));
    setAssets(await listAssets(db, business.id));
    const s = await daySummary(db, business.id, from, to);
    setSummary(s);
  }, [business, from, to]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const profit = summary ? summary.revenueMinor - summary.expenseMinor : 0;

  const addJournal = async () => {
    if (!business || !memo.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveJournalEntry(db, {
        businessId: business.id,
        day: new Date().toISOString().slice(0, 10),
        memo: memo.trim(),
        debitMinor: parseMoney(debit),
        creditMinor: parseMoney(credit),
      });
      setMemo(''); setDebit(''); setCredit('');
      await load();
    }, {
      setBusy,
      onError: setErr,
    });
  };

  const addAsset = async () => {
    if (!business || !assetName.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveAsset(db, {
        businessId: business.id, name: assetName.trim(),
        costMinor: parseMoney(assetCost), lifeMonths: Number(assetLife) || 60,
        purchasedAt: new Date().toISOString(),
      });
      setAssetName(''); setAssetCost('');
      await load();
    }, {
      setBusy,
      onError: setErr,
    });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('accounting.title')}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 8, paddingBottom: 4 }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        {TABS.map((x) => (
          <Chip key={x} label={t(`accounting.tab.${x}`)} selected={tab === x} onPress={() => setTab(x)} />
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        {tab === 'pnl' ? (
          <>
            <Card style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('accounting.thisMonth')}</Text>
              <KeyValue label={t('accounting.revenue')} value={formatMoney(summary?.revenueMinor ?? 0, currency)} />
              <KeyValue label={t('accounting.expenses')} value={formatMoney(summary?.expenseMinor ?? 0, currency)} />
              <KeyValue
                label={t('accounting.profit')}
                value={formatMoney(profit, currency)}
                strong
                tone={profit >= 0 ? 'success' : 'danger'}
              />
            </Card>
            <Card style={{ gap: 8 }}>
              <KeyValue label={t('accounting.salesCount')} value={String(summary?.salesCount ?? 0)} />
              <KeyValue label={t('accounting.collected')} value={formatMoney(summary?.collectedMinor ?? 0, currency)} />
              <KeyValue label={t('accounting.creditGiven')} value={formatMoney(summary?.creditGivenMinor ?? 0, currency)} />
            </Card>
            <Text style={{ fontSize: 11, color: theme.textMuted, lineHeight: 16 }}>{t('accounting.pnlNote')}</Text>
          </>
        ) : null}

        {tab === 'journal' ? (
          <>
            <Card style={{ gap: 10 }}>
              <Field label={t('accounting.memo')} value={memo} onChangeText={setMemo} placeholder={t('accounting.memoPlaceholder')} />
              <Row gap={8}>
                <View style={{ flex: 1 }}><Field label={t('accounting.debit')} value={debit} onChangeText={setDebit} keyboardType="decimal-pad" /></View>
                <View style={{ flex: 1 }}><Field label={t('accounting.credit')} value={credit} onChangeText={setCredit} keyboardType="decimal-pad" /></View>
              </Row>
              <Button title={t('accounting.addEntry')} onPress={addJournal} loading={busy} disabled={busy || !memo.trim()} icon="add-circle-outline" />
            </Card>
            {journal.length === 0 ? (
              <EmptyState icon="journal-outline" title={t('accounting.noEntries')} />
            ) : (
              journal.map((j) => (
                <Card key={j.id} style={{ padding: spacing.md }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{j.memo}</Text>
                      <Text style={{ fontSize: 11, color: theme.textMuted }}>{j.day}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 12, color: theme.success, fontVariant: ['tabular-nums'] }}>Dr {formatMoney(j.debitMinor, currency)}</Text>
                      <Text style={{ fontSize: 12, color: theme.danger, fontVariant: ['tabular-nums'] }}>Cr {formatMoney(j.creditMinor, currency)}</Text>
                    </View>
                  </Row>
                </Card>
              ))
            )}
          </>
        ) : null}

        {tab === 'assets' ? (
          <>
            <Card style={{ gap: 10 }}>
              <Field label={t('accounting.assetName')} value={assetName} onChangeText={setAssetName} placeholder="Freezer" />
              <Row gap={8}>
                <View style={{ flex: 1 }}><Field label={t('accounting.cost')} value={assetCost} onChangeText={setAssetCost} keyboardType="decimal-pad" /></View>
                <View style={{ flex: 1 }}><Field label={t('accounting.life')} value={assetLife} onChangeText={setAssetLife} keyboardType="number-pad" hint={t('accounting.lifeHint')} /></View>
              </Row>
              <Button title={t('accounting.addAsset')} onPress={addAsset} loading={busy} disabled={busy || !assetName.trim()} icon="cube-outline" />
            </Card>
            {assets.length === 0 ? (
              <EmptyState icon="cube-outline" title={t('accounting.noAssets')} />
            ) : (
              assets.map((a) => {
                const d = straightLineDepreciation(a);
                return (
                  <Card key={a.id} style={{ padding: spacing.md, gap: 6 }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>{a.name}</Text>
                      <Badge tone="info" label={t('accounting.months', { n: d.monthsElapsed })} />
                    </Row>
                    <KeyValue label={t('accounting.cost')} value={formatMoney(a.costMinor, currency)} />
                    <KeyValue label={t('accounting.perMonth')} value={formatMoney(d.perMonthMinor, currency)} />
                    <KeyValue label={t('accounting.bookValue')} value={formatMoney(d.bookValueMinor, currency)} strong />
                  </Card>
                );
              })
            )}
          </>
        ) : null}
        {summary ? <SectionTitle title={t('accounting.period')} icon="calendar-outline" /> : null}
        {summary ? <Text style={{ fontSize: 11, color: theme.textMuted }}>{formatDate(from)} → {formatDate(to)}</Text> : null}
      </ScrollView>
    </Screen>
  );
}
