/**
 * Party reports — both sides of the ledger: what customers owe you and what you
 * owe suppliers, in one place.
 *
 * Dues only shows one side. A shopkeeper deciding whether they can afford a
 * purchase needs both numbers, so they are shown together with the net.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { partyBalances, type PartyBalance } from '../src/db/repositories/operations';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Card, EmptyState, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function PartyReportsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [rows, setRows] = useState<PartyBalance[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    await runAction(async () => {
      const db = await getDatabase();
      setRows(await partyBalances(db, business.id));
    }, { onError: setErr });
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const receivable = rows.reduce((s, r) => s + r.owedToYouMinor, 0);
  const payable = rows.reduce((s, r) => s + r.youOweMinor, 0);

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('partyReports.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Row gap={8}>
          <View style={{ flex: 1 }}>
            <Card style={{ gap: 2 }}>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('partyReports.receivable')}</Text>
              <Text style={{ fontSize: 20, fontWeight: '900', color: theme.success }}>{formatMoney(receivable, currency)}</Text>
            </Card>
          </View>
          <View style={{ flex: 1 }}>
            <Card style={{ gap: 2 }}>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('partyReports.payable')}</Text>
              <Text style={{ fontSize: 20, fontWeight: '900', color: theme.danger }}>{formatMoney(payable, currency)}</Text>
            </Card>
          </View>
        </Row>

        <Card style={{ gap: 2 }}>
          <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('partyReports.net')}</Text>
          <Text style={{ fontSize: 18, fontWeight: '900', color: receivable - payable >= 0 ? theme.success : theme.danger }}>
            {formatMoney(receivable - payable, currency)}
          </Text>
          <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('partyReports.netHint')}</Text>
        </Card>

        {rows.length === 0 ? (
          <EmptyState icon="people-outline" title={t('partyReports.none')} body={t('partyReports.noneBody')} />
        ) : rows.map((r) => (
          <Card key={`${r.name}-${r.id}`}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>{r.name}</Text>
              {r.owedToYouMinor > 0 ? (
                <Badge tone="success" label={`+${formatMoney(r.owedToYouMinor, currency)}`} />
              ) : (
                <Badge tone="danger" label={`−${formatMoney(r.youOweMinor, currency)}`} />
              )}
            </Row>
          </Card>
        ))}

        <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('partyReports.note')}</Text>
      </ScrollView>
    </Screen>
  );
}
