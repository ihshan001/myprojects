/**
 * Books — the trial balance.
 *
 * This screen deliberately shows whether debits equal credits instead of only
 * listing accounts. A trial balance that does not balance means something is
 * wrong with the ledger, and hiding that would make the report worse than
 * useless.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { trialBalance, type TrialBalance } from '../src/db/repositories/operations';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Card, ErrorBanner, IconButton, KeyValue, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function BooksScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [tb, setTb] = useState<TrialBalance | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [year] = useState(new Date().getFullYear());

  const load = useCallback(async () => {
    if (!business) return;
    await runAction(async () => {
      const db = await getDatabase();
      setTb(await trialBalance(db, business.id, `${year}-01-01`, `${year}-12-31`));
    }, { onError: setErr });
  }, [business, year]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('books.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('books.period', { year })}</Text>

        {tb ? (
          <>
            <Card style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>{t('books.status')}</Text>
                <Badge tone={tb.balanced ? 'success' : 'danger'} label={tb.balanced ? t('books.balanced') : t('books.unbalanced')} />
              </Row>
              <KeyValue label={t('books.totalDebit')} value={formatMoney(tb.totalDebit, currency)} />
              <KeyValue label={t('books.totalCredit')} value={formatMoney(tb.totalCredit, currency)} />
              {!tb.balanced ? (
                <Text style={{ fontSize: 12, color: theme.danger }}>{t('books.difference', { amount: formatMoney(tb.totalDebit - tb.totalCredit, currency) })}</Text>
              ) : null}
            </Card>

            {tb.rows.length === 0 ? (
              <Card><Text style={{ fontSize: 13, color: theme.textMuted }}>{t('books.empty')}</Text></Card>
            ) : (
              <Card style={{ gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, flex: 1 }}>{t('books.account')}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, width: 90, textAlign: 'right' }}>{t('books.debit')}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, width: 90, textAlign: 'right' }}>{t('books.credit')}</Text>
                </Row>
                {tb.rows.map((r) => (
                  <Row key={r.account} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                    <Text style={{ fontSize: 13, color: theme.text, flex: 1 }} numberOfLines={1}>{r.account}</Text>
                    <Text style={{ fontSize: 12, color: theme.textSoft, width: 90, textAlign: 'right' }}>
                      {r.debitMinor ? formatMoney(r.debitMinor, currency) : '—'}
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textSoft, width: 90, textAlign: 'right' }}>
                      {r.creditMinor ? formatMoney(r.creditMinor, currency) : '—'}
                    </Text>
                  </Row>
                ))}
              </Card>
            )}
          </>
        ) : null}

        <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('books.note')}</Text>
      </ScrollView>
    </Screen>
  );
}
