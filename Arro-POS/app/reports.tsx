/** Reports — sales trend, top sellers, profit & loss, VAT and stock value. */

import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  daySummary, salesTrend, stockValue, topProducts, type DaySummary, type TopProduct,
} from '../src/db/repositories';
import { formatMoney, formatRate } from '../src/core/money';
import { endOfDayIso, startOfDayIso } from '../src/lib/format';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Card, Chip, EmptyState, IconButton, KeyValue, Row, Screen, SectionTitle } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

type TrendPoint = Awaited<ReturnType<typeof salesTrend>>[number];

export default function ReportsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [top, setTop] = useState<TopProduct[]>([]);
  const [summary, setSummary] = useState<DaySummary | null>(null);
  const [stock, setStock] = useState({ costMinor: 0, retailMinor: 0, itemCount: 0 });

  const { from, to } = useMemo(() => {
    const f = new Date();
    f.setDate(f.getDate() - (days - 1));
    return { from: startOfDayIso(f), to: endOfDayIso() };
  }, [days]);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    const [tr, tp, sum, sv] = await Promise.all([
      salesTrend(db, business.id, from, to),
      topProducts(db, business.id, from, to, 8),
      daySummary(db, business.id, from, to),
      stockValue(db, business.id),
    ]);
    setTrend(tr);
    setTop(tp);
    setSummary(sum);
    setStock(sv);
  }, [business, from, to]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const maxTrend = Math.max(1, ...trend.map((p) => p.totalMinor));
  const grossProfit = (summary?.revenueMinor ?? 0) - (summary?.costMinor ?? 0);
  const netProfit = grossProfit - (summary?.expenseMinor ?? 0);
  const marginPct = summary && summary.revenueMinor > 0 ? Math.round((grossProfit / summary.revenueMinor) * 100) : 0;

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('reports.title')}</Text>
      </View>
      <Row gap={8} style={{ paddingHorizontal: spacing.lg, paddingTop: 10 }}>
        {([7, 30, 90] as const).map((d) => (
          <Chip key={d} label={d === 7 ? t('sales.week') : d === 30 ? t('sales.month') : `${d} days`} selected={days === d} onPress={() => setDays(d)} />
        ))}
      </Row>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + 40 }}>
        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('reports.salesByDay')}</Text>
          {trend.length === 0 ? <EmptyState icon="stats-chart-outline" title={t('reports.noData')} /> : (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 140, marginTop: 6 }}>
              {trend.map((p) => (
                <View key={p.day} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <View style={{ width: '100%', height: Math.max(3, (p.totalMinor / maxTrend) * 110), backgroundColor: theme.primary, borderRadius: 3, opacity: 0.9 }} />
                </View>
              ))}
            </View>
          )}
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 10, color: theme.textMuted }}>{trend[0]?.day ?? ''}</Text>
            <Text style={{ fontSize: 10, color: theme.textMuted }}>{trend[trend.length - 1]?.day ?? ''}</Text>
          </Row>
        </Card>

        <SectionTitle title={t('reports.profit')} icon="trending-up-outline" />
        <Card style={{ gap: 4 }}>
          <KeyValue label={t('reports.revenue')} value={formatMoney(summary?.revenueMinor ?? 0, currency)} />
          <KeyValue label={t('common.cost')} value={`−${formatMoney(summary?.costMinor ?? 0, currency)}`} tone="danger" />
          <KeyValue label={t('reports.grossProfit')} value={formatMoney(grossProfit, currency)} tone={grossProfit >= 0 ? 'success' : 'danger'} />
          <KeyValue label={t('home.expenses')} value={`−${formatMoney(summary?.expenseMinor ?? 0, currency)}`} tone="danger" />
          <KeyValue label={t('reports.netProfit')} value={formatMoney(netProfit, currency)} strong tone={netProfit >= 0 ? 'success' : 'danger'} />
          <Badge tone={marginPct >= 20 ? 'success' : marginPct >= 10 ? 'warning' : 'danger'} label={`${t('reports.margin')} ${marginPct}%`} />
        </Card>

        <SectionTitle title={t('reports.topProducts')} icon="trophy-outline" />
        <Card style={{ gap: 6 }}>
          {top.length === 0 ? <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('reports.noData')}</Text> : null}
          {top.map((p, idx) => (
            <Row key={`${p.productId ?? idx}`} style={{ justifyContent: 'space-between' }}>
              <Row gap={8} style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.textMuted, width: 18 }}>{idx + 1}</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text, flex: 1 }} numberOfLines={1}>{p.name}</Text>
              </Row>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(p.revenueMinor, currency)}</Text>
            </Row>
          ))}
        </Card>

        <SectionTitle title={t('reports.vat')} icon="receipt-outline" />
        <Card style={{ gap: 4 }}>
          <KeyValue label={t('reports.taxable')} value={formatMoney(summary?.vatMinor ?? 0, currency)} />
          <KeyValue label={t('reports.taxCollected')} value={formatMoney(summary?.vatMinor ?? 0, currency)} tone="success" />
          <Text style={{ fontSize: 11, color: theme.textMuted }}>
            VAT breakdown uses per-product rates; multiple rates are printed separately on each receipt.
          </Text>
        </Card>

        <SectionTitle title={t('reports.stock')} icon="cube-outline" />
        <Card style={{ gap: 4 }}>
          <KeyValue label={t('products.count', { count: stock.itemCount })} value={formatMoney(stock.retailMinor, currency)} />
          <KeyValue label={t('common.cost')} value={formatMoney(stock.costMinor, currency)} />
          <KeyValue label={t('reports.grossProfit')} value={formatMoney(stock.retailMinor - stock.costMinor, currency)} tone="success" />
        </Card>
      </ScrollView>
    </Screen>
  );
}
