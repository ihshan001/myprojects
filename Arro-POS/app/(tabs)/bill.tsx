/**
 * Bill — the counter screen.
 * Phone: product grid with a sticky cart bar. Tablet/web: two panes.
 * Everything here works offline; taps land in the cart in under 100 ms.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useAppStore } from '../../src/state/useAppStore';
import { useCartTotals } from '../../src/hooks/useCartTotals';
import { findByBarcode } from '../../src/db/repositories';
import { getDatabase } from '../../src/db';
import { formatMoney } from '../../src/core/money';
import { formatMinor } from '../../src/core/money';
import { Badge, Chip, EmptyState, IconButton, Row, Screen, TextButton } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';
import type { Product } from '../../src/core/types';
import { CartPanel, CartBar } from '../../src/ui/cart';
import { BarcodeScanner } from '../../src/ui/BarcodeScanner';

export default function BillScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const business = useAppStore((s) => s.business);
  const products = useAppStore((s) => s.products);
  const categories = useAppStore((s) => s.categories);
  const addLine = useAppStore((s) => s.addLine);
  const cart = useAppStore((s) => s.cart);
  const loadCartDraft = useAppStore((s) => s.loadCartDraft);
  const totals = useCartTotals();
  const currency = business?.currency ?? 'LKR';
  const twoPane = width >= 900;

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [draftOffer, setDraftOffer] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const had = await loadCartDraft();
      if (!cancelled && had) setDraftOffer(true);
    })();
    return () => { cancelled = true; };
  }, [loadCartDraft]);

  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'web') return;
    const timer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(timer);
  }, []));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryId && p.categoryId !== categoryId) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q)
        || (p.sku ?? '').toLowerCase().includes(q)
        || (p.barcode ?? '').includes(q);
    });
  }, [products, query, categoryId]);

  const onAdd = useCallback((product: Product) => {
    addLine(product, 1000);
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
  }, [addLine]);

  const onSubmitSearch = useCallback(async () => {
    const term = query.trim();
    if (!term || !business) return;
    const exact = products.find((p) => p.barcode === term || (p.sku ?? '').toLowerCase() === term.toLowerCase());
    if (exact) {
      onAdd(exact);
      setQuery('');
      return;
    }
    if (filtered.length === 1) {
      onAdd(filtered[0]);
      setQuery('');
      return;
    }
    const db = await getDatabase();
    const byBarcode = await findByBarcode(db, business.id, term);
    if (byBarcode) {
      onAdd(byBarcode);
      setQuery('');
    }
  }, [query, products, filtered, business, onAdd]);

  const handleScanned = useCallback(async (code: string) => {
    if (!business) return;
    const local = products.find((p) => p.barcode === code);
    if (local) {
      onAdd(local);
      setScanOpen(false);
      setScanMessage(null);
      return;
    }
    const db = await getDatabase();
    const found = await findByBarcode(db, business.id, code);
    if (found) {
      onAdd(found);
      setScanOpen(false);
      setScanMessage(null);
    } else {
      setScanMessage(t('scanner.notFound'));
    }
  }, [business, products, onAdd, t]);

  const catChips = useMemo(() => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
      <Chip label={t('common.all')} selected={!categoryId} onPress={() => setCategoryId(null)} />
      {categories.map((c) => (
        <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(categoryId === c.id ? null : c.id)} />
      ))}
    </View>
  ), [categories, categoryId, t]);

  const grid = (
    <>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>
        <View style={[styles.searchWrap, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Ionicons name="search" size={19} color={theme.textMuted} />
          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={onSubmitSearch}
            placeholder={t('common.searchProducts')}
            placeholderTextColor={theme.textMuted}
            style={{ flex: 1, fontSize: 16, color: theme.text, paddingVertical: Platform.OS === 'web' ? 10 : 4 }}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            submitBehavior="submit"
          />
          {query.length > 0 ? <IconButton icon="close-circle" onPress={() => setQuery('')} size={18} /> : null}
          <Pressable onPress={() => setScanOpen(true)} style={{ padding: 6 }} accessibilityLabel={t('common.scan')}>
            <Ionicons name="barcode-outline" size={22} color={theme.primary} />
          </Pressable>
        </View>
      </View>
      {catChips}
      <FlatList
        data={filtered}
        key={`${twoPane ? 'pane' : 'single'}-${filtered.length > 30 ? 'cols3' : 'cols2'}`}
        keyExtractor={(p) => p.id}
        numColumns={twoPane ? 3 : 2}
        columnWrapperStyle={{ gap: 10, paddingHorizontal: spacing.lg }}
        contentContainerStyle={{ gap: 10, paddingBottom: twoPane ? 24 : 130 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={18}
        windowSize={9}
        ListEmptyComponent={<EmptyState icon="pricetags-outline" title={t('common.noResults')} body={query ? t('products.noMatch', { q: query }) : undefined} />}
        renderItem={({ item }) => {
          const out = item.trackStock && item.stockMilli <= 0;
          // Same threshold the catalogue uses, so the two screens never
          // disagree about what "running out" means.
          const low = item.trackStock && !out && item.stockMilli <= item.lowStockMilli;
          return (
            <Pressable
              onPress={() => onAdd(item)}
              disabled={out}
              style={({ pressed }) => ({
                flex: 1, backgroundColor: theme.surface, borderRadius: radius.md, borderWidth: 1,
                borderColor: pressed ? theme.primary : theme.border, padding: 12, gap: 6, minHeight: 96,
                opacity: out ? 0.5 : 1,
              })}
            >
              {/* A photo turns a list of names into a shelf you recognise. The
                  image is optional and the tile does not change height without
                  one, so a shop that never adds photos sees no broken layout. */}
              {item.imageUri ? (
                <Image
                  source={{ uri: item.imageUri }}
                  style={{ width: '100%', height: 56, borderRadius: radius.sm, backgroundColor: theme.surfaceAlt }}
                  resizeMode="cover"
                />
              ) : null}
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }} numberOfLines={2}>{item.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 'auto', gap: 4 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.primary }}>
                  {formatMoney(item.priceMinor, currency)}
                  {item.unit !== 'pcs' ? <Text style={{ fontSize: 10, color: theme.textMuted }}>/{item.unit}</Text> : null}
                </Text>
                {item.trackStock ? (
                  <Text style={{ fontSize: 10, color: out || low ? theme.danger : theme.textMuted }} numberOfLines={1}>
                    {/* "only 2 left" is the warning; a bare "2" beside a price
                        reads as a quantity in the bill, not as a shelf count. */}
                    {out
                      ? t('billing.outOfStock')
                      : low
                        ? t('billing.onlyLeft', { count: Math.floor(item.stockMilli / 1000) })
                        : `${formatMinor(Math.round(item.stockMilli / 1000), 0).replace(/,/g, '')}`}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        }}
      />
    </>
  );

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: spacing.lg, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text, flex: 1 }}>{t('billing.title')}</Text>
        {cart.lines.length > 0 ? (
          <Badge tone="primary" label={`${totals.itemCount} ${t('common.items')}`} />
        ) : null}
        <IconButton icon="time-outline" label={t('billing.heldBills')} onPress={() => router.push('/held')} />
      </View>

      {draftOffer && cart.lines.length > 0 ? (
        <Row style={{ marginHorizontal: spacing.lg, marginBottom: 6 }} gap={8}>
          <Badge tone="success" icon="save-outline" label={t('billing.draftRestored')} />
          <View style={{ flex: 1 }} />
          <TextButton title={t('action.dismiss')} onPress={() => setDraftOffer(false)} />
        </Row>
      ) : null}

      {twoPane ? (
        <Row align="stretch" gap={0} style={{ flex: 1 }}>
          <View style={{ flex: 1.35 }}>{grid}</View>
          <View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: theme.border }}>
            <CartPanel
              onCharge={() => router.push('/payment')}
              onCustomer={() => router.push('/customer-picker')}
              onSaveEstimate={() => router.push('/documents?kind=estimate')}
            />
          </View>
        </Row>
      ) : (
        <>
          <View style={{ flex: 1 }}>{grid}</View>
          <CartBar onPress={() => router.push('/cart')} totals={totals} currency={currency} />
        </>
      )}

      <BarcodeScanner
        visible={scanOpen}
        onClose={() => { setScanOpen(false); setScanMessage(null); }}
        onScanned={handleScanned}
        message={scanMessage}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md,
    borderWidth: 1, paddingHorizontal: 12, minHeight: 50,
  },
});
