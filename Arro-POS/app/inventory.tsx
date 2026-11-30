/** Inventory — stock value, item counts and quick jumps to product maintenance. */

import React, { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { lowStockProducts, stockValue } from '../src/db/repositories';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, IconButton, KeyValue, Row, Screen, StatTile } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function InventoryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const products = useAppStore((s) => s.products);
  const currency = business?.currency ?? 'LKR';
  const [stock, setStock] = useState({ costMinor: 0, retailMinor: 0, itemCount: 0 });
  const [low, setLow] = useState(0);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setStock(await stockValue(db, business.id));
    setLow((await lowStockProducts(db, business.id)).length);
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('more.products')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12 }}>
        <Row gap={12}>
          <StatTile label={t('home.stockValue')} value={formatMoney(stock.retailMinor, currency, { compact: true })} icon="cube-outline" tone="primary" />
          <StatTile label={t('common.cost')} value={formatMoney(stock.costMinor, currency, { compact: true })} icon="pricetag-outline" tone="info" />
        </Row>
        <Row gap={12}>
          <StatTile label={t('products.title')} value={String(products.length)} icon="albums-outline" tone="neutral" onPress={() => router.push('/(tabs)/products')} />
          <StatTile label={t('home.lowStock')} value={String(low)} icon="alert-circle-outline" tone="danger" onPress={() => router.push('/low-stock')} />
        </Row>
        <Card style={{ gap: 4 }}>
          <KeyValue label={t('reports.stock')} value={formatMoney(stock.retailMinor, currency)} />
          <KeyValue label={t('common.cost')} value={formatMoney(stock.costMinor, currency)} />
          <KeyValue label={t('reports.grossProfit')} value={formatMoney(stock.retailMinor - stock.costMinor, currency)} tone="success" />
        </Card>
        <Button title={t('products.new')} icon="add" onPress={() => router.push('/product/new')} />
        <Button title={t('import.title')} icon="cloud-upload-outline" variant="secondary" onPress={() => router.push('/import')} />
        <Button title={t('home.lowStock')} icon="alert-circle-outline" variant="secondary" onPress={() => router.push('/low-stock')} />
      </ScrollView>
    </Screen>
  );
}
