/**
 * Products — searchable stock list with quick stock adjustment and a one-tap
 * route into the full product editor.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../../src/state/useAppStore';
import { getDatabase } from '../../src/db';
import { adjustStock } from '../../src/db/repositories';
import { formatMoney, formatMinor } from '../../src/core/money';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Row, Screen } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';

export default function ProductsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const products = useAppStore((s) => s.products);
  const categories = useAppStore((s) => s.categories);
  const business = useAppStore((s) => s.business);
  const reloadCatalog = useAppStore((s) => s.reloadCatalog);
  const currency = business?.currency ?? 'LKR';
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState<string | null>(null);

  useFocusEffect(useCallback(() => { void reloadCatalog(); }, [reloadCatalog]));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryId && p.categoryId !== categoryId) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || (p.barcode ?? '').includes(q) || (p.sku ?? '').toLowerCase().includes(q);
    });
  }, [products, query, categoryId]);

  const quickAdjust = async (productId: string, delta: number) => {
    setAdjusting(productId);
    const db = await getDatabase();
    await adjustStock(db, productId, delta, 'adjust', 'quick adjust');
    await reloadCatalog();
    setAdjusting(null);
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: spacing.lg, gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text }}>{t('products.title')}</Text>
            <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('products.count', { count: products.length })}</Text>
          </View>
          <Button compact title={t('products.new')} icon="add" onPress={() => router.push('/product/new')} />
        </Row>
        <View style={[styles.search, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Ionicons name="search" size={18} color={theme.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('products.searchPlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={{ flex: 1, fontSize: 15, color: theme.text, paddingVertical: 8 }}
            autoCapitalize="none"
          />
          {query ? <IconButton icon="close-circle" size={16} onPress={() => setQuery('')} /> : null}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 54 }} contentContainerStyle={{ gap: 8, paddingHorizontal: spacing.lg, paddingVertical: 10 }}>
        <Chip label={t('common.all')} selected={!categoryId} onPress={() => setCategoryId(null)} />
        {categories.map((c) => (
          <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(categoryId === c.id ? null : c.id)} />
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        {filtered.length === 0 ? (
          <EmptyState
            icon="pricetags-outline"
            title={query ? t('common.noResults') : t('products.empty')}
            action={<Button compact title={t('products.new')} icon="add" onPress={() => router.push('/product/new')} />}
          />
        ) : null}
        {filtered.map((p) => {
          const low = p.trackStock && p.stockMilli <= p.lowStockMilli;
          const out = p.trackStock && p.stockMilli <= 0;
          const stockText = `${formatMinor(Math.round(p.stockMilli / 1000), 0).replace(/,/g, '')} ${p.unit === 'pcs' ? '' : p.unit}`.trim();
          return (
            <Card key={p.id} style={{ padding: spacing.md, gap: 8 }} onPress={() => router.push(`/product/${p.id}`)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }} numberOfLines={1}>{p.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {p.barcode ?? p.sku ?? categories.find((c) => c.id === p.categoryId)?.name ?? '—'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                    {formatMoney(p.priceMinor, currency)}
                  </Text>
                  {p.trackStock ? (
                    <Badge tone={out ? 'danger' : low ? 'warning' : 'success'} label={out ? t('billing.outOfStock') : stockText} />
                  ) : (
                    <Badge tone="neutral" label={t('billing.trackStockOff')} />
                  )}
                </View>
              </Row>
              <Row gap={8} style={{ justifyContent: 'flex-end' }}>
                {p.trackStock ? (
                  <>
                    <Pressable
                      onPress={() => quickAdjust(p.id, -1000)}
                      disabled={adjusting === p.id}
                      style={{ width: 36, height: 32, borderRadius: 8, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surfaceAlt }}
                    >
                      <Ionicons name="remove" size={16} color={theme.danger} />
                    </Pressable>
                    <Pressable
                      onPress={() => quickAdjust(p.id, 1000)}
                      disabled={adjusting === p.id}
                      style={{ width: 36, height: 32, borderRadius: 8, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surfaceAlt }}
                    >
                      <Ionicons name="add" size={16} color={theme.success} />
                    </Pressable>
                  </>
                ) : null}
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </Row>
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 12, minHeight: 46 },
});
