/**
 * Close the year — a summary of what a year earned, and a record that it was
 * reviewed.
 *
 * This does not delete anything. Closing a year in a shop's books means "I have
 * looked at these numbers", so it writes an activity-log entry and shows the
 * figures that were on screen at the time. Destroying the data to "close" it is
 * how people lose their history.
 */

import { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { closeYearSummary, type CloseYearSummary } from '../src/db/repositories/operations';
import { logActivity } from '../src/db/repositories';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Button, Card, ErrorBanner, IconButton, KeyValue, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function CloseYearScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [year, setYear] = useState(new Date().getFullYear() - 1);
  const [summary, setSummary] = useState<CloseYearSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setSummary(await closeYearSummary(db, business.id, year));
  }, [business, year]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const confirm = () => {
    if (!business || !summary) return;
    const message = t('closeYear.confirmBody', { year, amount: formatMoney(summary.profitMinor, currency) });
    const run = async () => {
      await runAction(async () => {
        const db = await getDatabase();
        await logActivity(db, business.id, 'year_closed',
          `${year}: sales ${formatMoney(summary.salesMinor, currency)}, profit ${formatMoney(summary.profitMinor, currency)}`);
        setClosed(true);
      }, { setBusy, onError: setErr });
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) void run();
      return;
    }
    Alert.alert(t('closeYear.confirmTitle'), message, [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('closeYear.confirm'), onPress: () => void run() },
    ]);
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('closeYear.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Row gap={8}>
          <View style={{ flex: 1 }}><Button compact variant={year === new Date().getFullYear() - 1 ? 'primary' : 'ghost'} title={String(new Date().getFullYear() - 1)} onPress={() => { setYear(new Date().getFullYear() - 1); setClosed(false); }} /></View>
          <View style={{ flex: 1 }}><Button compact variant={year === new Date().getFullYear() ? 'primary' : 'ghost'} title={String(new Date().getFullYear())} onPress={() => { setYear(new Date().getFullYear()); setClosed(false); }} /></View>
        </Row>

        {summary ? (
          <Card style={{ gap: 6 }}>
            <KeyValue label={t('closeYear.sales')} value={formatMoney(summary.salesMinor, currency)} strong />
            <KeyValue label={t('closeYear.bills')} value={String(summary.salesCount)} />
            <KeyValue label={t('closeYear.purchases')} value={formatMoney(summary.purchasesMinor, currency)} />
            <KeyValue label={t('closeYear.expenses')} value={formatMoney(summary.expensesMinor, currency)} />
            <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 6 }} />
            <KeyValue label={t('closeYear.profit')} value={formatMoney(summary.profitMinor, currency)} strong />
            <KeyValue label={t('closeYear.vat')} value={formatMoney(summary.vatCollectedMinor, currency)} />
          </Card>
        ) : null}

        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('closeYear.whatItDoes')}</Text>
          <Text style={{ fontSize: 12, lineHeight: 18, color: theme.textMuted }}>{t('closeYear.whatItDoesBody')}</Text>
        </Card>

        <Button
          title={closed ? t('closeYear.done') : t('closeYear.confirm')}
          onPress={confirm}
          disabled={busy || closed}
          loading={busy}
        />
      </ScrollView>
    </Screen>
  );
}
