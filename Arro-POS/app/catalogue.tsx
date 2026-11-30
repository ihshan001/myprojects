/**
 * Catalogue — every product in one table, with the numbers that decide things.
 *
 * The product list screen is for finding something to sell. This is for looking
 * at the shop as a whole: what each line earns, what is running out, and which
 * items are priced below cost. A shopkeeper scanning this should be able to spot
 * a mistake in ten seconds.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { catalogueOverview, type CatalogueRow } from '../src/db/repositories/operations';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

type Filter = 'all' | 'low' | 'loss';

export default function CatalogueScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [rows, setRows] = useState<CatalogueRow[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setRows(await catalogueOverview(db, business.id, {
      search,
      onlyLow: filter === 'low',
      limit: 500,
    }));
  }, [business, search, filter]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // A loss is a distinct alarm from low stock, so it filters in the screen
  // rather than needing a second query shape.
  const shown = filter === 'loss' ? rows.filter((r) => r.priceMinor > 0 && r.costMinor > r.priceMinor) : rows;

  const totals = shown.reduce(
    (a, r) => ({
      cost: a.cost + r.costMinor * Math.max(0, r.stockMilli) / 1000,
      retail: a.retail + r.priceMinor * Math.max(0, r.stockMilli) / 1000,
    }),
    { cost: 0, retail: 0 },
  );

  const mbp = (bp: number) => `${(bp / 100).toFixed(1)}%`;

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('catalogue.title')}</Text>
        <IconButton icon="add" onPress={() => router.push('/product/new')} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Field label={t('catalogue.search')} value={search} onChangeText={setSearch} placeholder={t('catalogue.searchPlaceholder')} />

        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          <Chip label={t('catalogue.all')} selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label={t('catalogue.lowOnly')} selected={filter === 'low'} onPress={() => setFilter('low')} />
          <Chip label={t('catalogue.lossOnly')} selected={filter === 'loss'} onPress={() => setFilter('loss')} />
        </Row>

        <Card style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('catalogue.count', { count: shown.length })}</Text>
            <Text style={{ fontSize: 12, color: theme.textMuted }}>
              {t('catalogue.stockValue')} {formatMoney(Math.round(totals.cost), currency)}
            </Text>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('catalogue.retailValue')}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
              {formatMoney(Math.round(totals.retail), currency)}
            </Text>
          </Row>
        </Card>

        {shown.length === 0 ? (
          <EmptyState icon="pricetags-outline" title={t('catalogue.none')} body={t('catalogue.noneBody')} />
        ) : shown.map((r) => {
          const isLoss = r.priceMinor > 0 && r.costMinor > r.priceMinor;
          const isLow = r.trackStock && r.stockMilli <= r.lowStockMilli;
          return (
            <Card key={r.id} style={{ gap: 6 }} onPress={() => router.push(`/product/${r.id}`)}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }} numberOfLines={1}>{r.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={1}>
                    {[r.categoryName, r.sku, r.barcode].filter(Boolean).join(' · ') || t('catalogue.noCode')}
                  </Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>{formatMoney(r.priceMinor, currency)}</Text>
              </Row>

              <Row gap={6} style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>
                  {t('catalogue.cost')} {formatMoney(r.costMinor, currency)}
                </Text>
                <Text style={{ fontSize: 11, color: isLoss ? theme.danger : theme.success, fontWeight: '700' }}>
                  {mbp(r.marginBp)}
                </Text>
                {r.trackStock ? (
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {t('catalogue.stock')} {(r.stockMilli / 1000).toFixed(r.stockMilli % 1000 === 0 ? 0 : 2)}
                  </Text>
                ) : (
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('catalogue.untracked')}</Text>
                )}
              </Row>

              {isLoss || isLow || !r.active ? (
                <Row gap={6} style={{ flexWrap: 'wrap' }}>
                  {isLoss ? <Badge tone="danger" label={t('catalogue.belowCost')} /> : null}
                  {isLow ? <Badge tone="warning" label={t('catalogue.low')} /> : null}
                  {!r.active ? <Badge tone="neutral" label={t('catalogue.inactive')} /> : null}
                </Row>
              ) : null}
            </Card>
          );
        })}

        {shown.length > 0 ? (
          <Button variant="ghost" title={t('catalogue.goProducts')} onPress={() => router.push('/products')} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
