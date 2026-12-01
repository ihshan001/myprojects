/** Expenses ledger — every rupee that left the till. */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { addExpense, deleteExpense, listExpenses } from '../src/db/repositories';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Expense } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
export default function ExpensesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';
  const [list, setList] = useState<Expense[]>([]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('Supplies');
  const [err, setErr] = useState<string | null>(null);

  const { from, to } = useMemo(() => {
    const f = new Date();
    f.setDate(f.getDate() - 90);
    return { from: f.toISOString().slice(0, 10), to: new Date().toISOString().slice(0, 10) };
  }, []);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listExpenses(db, business.id, from, to));
  }, [business, from, to]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    if (!business) return;
    const minor = parseMoney(amount);
    if (minor <= 0) return;
    await runAction(async () => {
      const db = await getDatabase();
      await addExpense(db, { businessId: business.id, category, amountMinor: minor, note: note || undefined, expenseDate: new Date().toISOString().slice(0, 10) });
      setAmount('');
      setNote('');
      await load();
    }, { onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('home.expenses')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Field label={t('common.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
          <Field label={t('common.notes')} value={note} onChangeText={setNote} />
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {['Supplies', 'Transport', 'Utilities', 'Salary', 'Rent', 'Other'].map((c) => (
              <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
            ))}
          </Row>
          <Button compact title={t('action.save')} onPress={save} icon="add" />
        </Card>
        {list.length === 0 ? <EmptyState icon="wallet-outline" title={t('common.empty')} /> : null}
        {list.map((e) => (
          <Card key={e.id} style={{ padding: spacing.md }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{e.category}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{formatDate(e.expenseDate)} · {e.note ?? '—'}</Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: '800', color: theme.danger }}>−{formatMoney(e.amountMinor, currency)}</Text>
              <IconButton icon="trash-outline" size={16} tone="danger" onPress={() => void runAction(async () => {
                const db = await getDatabase();
                await deleteExpense(db, e.id);
                await load();
              }, { onError: setErr })} />
            </Row>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
