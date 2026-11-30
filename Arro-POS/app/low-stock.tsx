/** Low stock — everything the next delivery should include. */

import React, { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { adjustStock, lowStockProducts } from '../src/db/repositories';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, EmptyState, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Product } from '../src/core/types';

export default function LowStockScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const reloadCatalog = useAppStore((s) => s.reloadCatalog);
  const currency = business?.currency ?? 'LKR';
  const [items, setItems] = useState<Product[]>([]);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setItems(await lowStockProducts(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const restock = async (productId: string) => {
    const db = await getDatabase();
    await adjustStock(db, productId, 10_000, 'purchase', 'restock +10');
    await reloadCatalog();
    await load();
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('home.lowStock')}</Text>
        <Badge tone={items.length ? 'danger' : 'success'} label={String(items.length)} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10 }}>
        {items.length === 0 ? <EmptyState icon="checkmark-done-outline" title={t('common.empty')} /> : null}
        {items.map((p) => (
          <Card key={p.id} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>{p.name}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{formatMoney(p.costMinor, currency)} · {p.unit}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.danger }}>{Math.round(p.stockMilli / 1000)} {p.unit}</Text>
                <Text style={{ fontSize: 10, color: theme.textMuted }}>{t('products.lowStockField')}: {Math.round(p.lowStockMilli / 1000)}</Text>
              </View>
            </Row>
            <Row style={{ justifyContent: 'flex-end' }}>
              <Button compact title="+10" icon="add" onPress={() => void restock(p.id)} />
            </Row>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
