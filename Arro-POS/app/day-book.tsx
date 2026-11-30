/** Day book — the end-of-day check: collections per method, expenses, net cash. */

import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  addExpense, daySummary, listExpenses, listSales, type DaySummary,
} from '../src/db/repositories';
import { formatMoney, parseMoney } from '../src/core/money';
import { endOfDayIso, formatTime, startOfDayIso } from '../src/lib/format';
import { saleStatusLabel } from '../src/lib/saleStatus';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, Divider, EmptyState, Field, IconButton, KeyValue, Row, Screen, SectionTitle } from '../src/ui/components';
import { radius, spacing, useTheme } from '../src/theme';
import type { Expense, Sale } from '../src/core/types';

const RANGES = [
  { key: 'today', labelKey: 'common.today', days: 0 },
  { key: 'week', labelKey: 'common.thisWeek', days: 7 },
  { key: 'month', labelKey: 'common.thisMonth', days: 30 },
] as const;

export default function DayBookScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';
  const [range, setRange] = useState<'today' | 'week' | 'month'>('today');
  const [summary, setSummary] = useState<DaySummary | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [showExpense, setShowExpense] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseNote, setExpenseNote] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Supplies');

  const { from, to } = useMemo(() => {
    if (range === 'today') return { from: startOfDayIso(), to: endOfDayIso() };
    const f = new Date();
    f.setDate(f.getDate() - (range === 'week' ? 6 : 29));
    return { from: startOfDayIso(f), to: endOfDayIso() };
  }, [range]);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    const [sum, exp, list] = await Promise.all([
      daySummary(db, business.id, from, to),
      listExpenses(db, business.id, from.slice(0, 10), to.slice(0, 10)),
      listSales(db, { businessId: business.id, from, to, limit: 60, status: ['paid', 'partial', 'credit', 'returned'] }),
    ]);
    setSummary(sum);
    setExpenses(exp);
    setSales(list);
  }, [business, from, to]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const saveExpense = async () => {
    if (!business) return;
    const amount = parseMoney(expenseAmount);
    if (amount <= 0) return;
    const db = await getDatabase();
    await addExpense(db, {
      businessId: business.id,
      category: expenseCategory,
      amountMinor: amount,
      note: expenseNote || undefined,
      expenseDate: new Date().toISOString().slice(0, 10),
    });
    setExpenseAmount('');
    setExpenseNote('');
    setShowExpense(false);
    await load();
  };

  const methods = Object.entries(summary?.byMethod ?? {}).filter(([m]) => m !== 'credit');
  const netCash = (summary?.byMethod.cash ?? 0) - (summary?.expenseMinor ?? 0);

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('dayBook.title')}</Text>
      </View>
      <Row gap={8} style={{ paddingHorizontal: spacing.lg, paddingTop: 10 }}>
        {RANGES.map((r) => (
          <Chip key={r.key} label={t(r.labelKey)} selected={range === r.key} onPress={() => setRange(r.key)} />
        ))}
      </Row>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + 40 }}>
        <Card style={{ backgroundColor: theme.primary, borderColor: theme.primary, gap: 4 }}>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700' }}>{t('dayBook.netCash')}</Text>
          <Text style={{ color: '#fff', fontSize: 32, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{formatMoney(netCash, currency)}</Text>
          <Row gap={10} style={{ marginTop: 4 }}>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11 }}>{t('dayBook.salesCount')}: {summary?.salesCount ?? 0}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11 }}>{t('reports.revenue')}: {formatMoney(summary?.revenueMinor ?? 0, currency, { compact: true })}</Text>
          </Row>
        </Card>

        <SectionTitle title={t('dayBook.byMethod')} icon="card-outline" />
        <Card style={{ gap: 6 }}>
          {methods.length === 0 ? <Text style={{ color: theme.textMuted, fontSize: 13 }}>{t('common.empty')}</Text> : null}
          {methods.map(([method, amount]) => (
            <KeyValue key={method} label={method.toUpperCase()} value={formatMoney(amount, currency)} />
          ))}
          <Divider />
          <KeyValue label={t('dayBook.creditGiven')} value={formatMoney(summary?.creditGivenMinor ?? 0, currency)} tone="danger" />
          {summary && summary.refundMinor > 0 ? <KeyValue label={t('dayBook.refunds')} value={formatMoney(summary.refundMinor, currency)} tone="danger" /> : null}
          <KeyValue label={t('home.collected')} value={formatMoney(summary?.collectedMinor ?? 0, currency)} tone="success" />
          <KeyValue label={t('common.vat')} value={formatMoney(summary?.vatMinor ?? 0, currency)} />
          <KeyValue label={t('home.expenses')} value={`−${formatMoney(summary?.expenseMinor ?? 0, currency)}`} tone="danger" />
        </Card>

        <SectionTitle
          title={t('dayBook.expenses')}
          icon="wallet-outline"
          action={<Button compact title={t('dayBook.addExpense')} icon="add" onPress={() => setShowExpense((v) => !v)} />}
        />
        {showExpense ? (
          <Card style={{ gap: 10 }}>
            <Field label={t('common.amount')} value={expenseAmount} onChangeText={setExpenseAmount} keyboardType="decimal-pad" autoFocus />
            <Field label={t('dayBook.expenseNote')} value={expenseNote} onChangeText={setExpenseNote} />
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {['Supplies', 'Transport', 'Utilities', 'Salary', 'Rent', 'Other'].map((c) => (
                <Chip key={c} label={c} selected={expenseCategory === c} onPress={() => setExpenseCategory(c)} />
              ))}
            </Row>
            <Button compact title={t('action.save')} onPress={saveExpense} />
          </Card>
        ) : null}
        <Card style={{ gap: 4 }}>
          {expenses.length === 0 ? <Text style={{ color: theme.textMuted, fontSize: 13 }}>{t('common.empty')}</Text> : null}
          {expenses.map((e) => (
            <Row key={e.id} style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }}>{e.category}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{e.note ?? e.expenseDate}</Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.danger }}>−{formatMoney(e.amountMinor, currency)}</Text>
            </Row>
          ))}
        </Card>

        <SectionTitle title={t('dayBook.recentBills')} icon="receipt-outline" />
        {sales.length === 0 ? <EmptyState icon="receipt-outline" title={t('sales.empty')} /> : null}
        <Card style={{ gap: 2, padding: 0 }}>
          {sales.map((s, idx) => (
            <Pressable
              key={s.id}
              onPress={() => router.push(`/receipt/${s.id}`)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: theme.border }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{s.number}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{s.customerName ?? t('common.walkIn')} · {formatTime(s.createdAt)}</Text>
              </View>
              <Badge tone={s.status === 'paid' ? 'success' : s.status === 'returned' ? 'danger' : 'warning'} label={saleStatusLabel(t, s.status)} />
              <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(s.totalMinor, currency)}</Text>
            </Pressable>
          ))}
        </Card>
      </ScrollView>
    </Screen>
  );
}
