/**
 * Tax returns — build a VAT period from the real sales and purchase records,
 * then mark it filed. No external tax API: this is the working paper a
 * bookkeeper needs, computed offline.
 */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { buildTaxPeriod, fileTaxPeriod, listTaxPeriods } from '../src/db/repositories/backoffice';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, IconButton, KeyValue, Row, Screen, SectionTitle } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { TaxKind, TaxPeriod } from '../src/core/types';

const KINDS: TaxKind[] = ['vat', 'income'];
const MONTHS = [1, 3, 6, 12];

export default function TaxScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [periods, setPeriods] = useState<TaxPeriod[]>([]);
  const [kind, setKind] = useState<TaxKind>('vat');
  const [months, setMonths] = useState(3);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setPeriods(await listTaxPeriods(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const range = useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setMonth(from.getMonth() - months);
    return { fromAt: from.toISOString(), toAt: to.toISOString() };
  }, [months]);

  const build = async () => {
    if (!business) return;
    setBusy(true);
    try {
      const db = await getDatabase();
      await buildTaxPeriod(db, { businessId: business.id, kind, ...range });
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('tax.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }}>
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('tax.build')}</Text>
          <Row gap={8}>
            {KINDS.map((k) => (
              <Chip key={k} label={t(`tax.kind.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
            ))}
          </Row>
          <Row gap={8}>
            {MONTHS.map((m) => (
              <Chip key={m} label={t('tax.months', { n: m })} selected={months === m} onPress={() => setMonths(m)} />
            ))}
          </Row>
          <Text style={{ fontSize: 11, color: theme.textMuted }}>
            {formatDate(range.fromAt)} → {formatDate(range.toAt)}
          </Text>
          <Button title={t('tax.calculate')} onPress={build} loading={busy} disabled={busy} icon="calculator-outline" />
        </Card>

        <SectionTitle title={t('tax.periods')} icon="document-attach-outline" />
        {periods.length === 0 ? (
          <EmptyState icon="document-attach-outline" title={t('tax.empty')} body={t('tax.emptyBody')} />
        ) : (
          periods.map((p) => (
            <Card key={p.id} style={{ gap: 8 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>
                  {formatDate(p.fromAt)} → {formatDate(p.toAt)}
                </Text>
                <Badge tone={p.status === 'filed' ? 'success' : 'warning'} label={t(`tax.status.${p.status}`)} />
              </Row>
              <KeyValue label={t('tax.output')} value={formatMoney(p.outputMinor, currency)} />
              <KeyValue label={t('tax.input')} value={formatMoney(p.inputMinor, currency)} />
              <KeyValue
                label={t('tax.net')}
                value={formatMoney(p.netMinor, currency)}
                strong
                tone={p.netMinor > 0 ? 'danger' : 'success'}
              />
              {p.status === 'draft' ? (
                <Button compact title={t('tax.file')} variant="secondary" onPress={() => void (async () => {
                  const db = await getDatabase();
                  await fileTaxPeriod(db, p.id);
                  await load();
                })()} />
              ) : (
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{p.filedAt ? t('tax.filedOn', { d: formatDate(p.filedAt) }) : ''}</Text>
              )}
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
