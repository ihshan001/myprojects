/**
 * New purchase order — pick a supplier, search products, set quantities and
 * costs. Saved as a draft or straight to 'ordered'.
 */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../../src/db';
import { createPurchaseOrder, listSuppliers } from '../../src/db/repositories/procurement';
import { listProducts } from '../../src/db/repositories';
import { formatMoney, parseMoney } from '../../src/core/money';
import { useAppStore } from '../../src/state/useAppStore';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen, SectionTitle } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';
import type { Product, Supplier, Unit } from '../../src/core/types';

import { runAction } from '../../src/lib/runAction';
interface DraftLine { key: string; productId: string | null; name: string; unit: Unit; qty: string; cost: string }

export default function NewPurchaseScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { supplierId: presetSupplier } = useLocalSearchParams<{ supplierId?: string }>();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [supplierId, setSupplierId] = useState<string | null>(presetSupplier ?? null);
  const [query, setQuery] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    void (async () => {
      if (!business) return;
      const db = await getDatabase();
      setSuppliers(await listSuppliers(db, business.id));
      setProducts(await listProducts(db, { businessId: business.id, limit: 300 }));
    })();
  }, [business]));

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = products.filter((p) => !lines.some((l) => l.productId === p.id));
    if (!q) return base.slice(0, 6);
    return base.filter((p) => p.name.toLowerCase().includes(q) || (p.barcode ?? '').includes(q)).slice(0, 8);
  }, [products, query, lines]);

  const add = (p: Product) => {
    setLines((prev) => [...prev, {
      key: p.id, productId: p.id, name: p.name, unit: p.unit,
      qty: '1', cost: ((p.costMinor || p.priceMinor) / 100).toString(),
    }]);
    setQuery('');
  };

  const patch = (key: string, field: 'qty' | 'cost', value: string) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, [field]: value } : l)));
  };

  const lineTotal = (l: DraftLine) => Math.round((parseMoney(l.cost) * Math.round(parseMoney(l.qty) * 1000)) / 1000);
  const total = lines.reduce((s, l) => s + lineTotal(l), 0);
  const supplier = suppliers.find((s) => s.id === supplierId) ?? null;

  const save = async (status: 'draft' | 'ordered') => {
    if (!business || lines.length === 0) return;
    await runAction(async () => {
      const db = await getDatabase();
      const po = await createPurchaseOrder(db, {
        businessId: business.id,
        supplierId,
        supplierName: supplier?.name ?? null,
        status,
        items: lines.map((l) => ({
          productId: l.productId,
          name: l.name,
          unit: l.unit,
          qtyMilli: Math.max(1, Math.round(parseMoney(l.qty) * 1000)),
          unitCostMinor: parseMoney(l.cost),
        })),
      });
      router.replace(`/purchase/${po.id}`);
    }, {
      setBusy,
      onError: setErr,
    });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('purchases.new')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <SectionTitle title={t('purchases.supplier')} icon="business-outline" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <PressableChip label={t('purchases.noSupplier')} selected={supplierId === null} onPress={() => setSupplierId(null)} />
          {suppliers.map((s) => (
            <PressableChip key={s.id} label={s.name} selected={supplierId === s.id} onPress={() => setSupplierId(s.id)} />
          ))}
        </ScrollView>

        <SectionTitle title={t('purchases.addItems')} icon="cube-outline" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, paddingHorizontal: 12, backgroundColor: theme.surface }}>
          <Ionicons name="search" size={18} color={theme.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('products.searchPlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={{ flex: 1, paddingVertical: 10, fontSize: 15, color: theme.text }}
          />
        </View>
        {results.map((p) => (
          <Card key={p.id} style={{ padding: spacing.md }} onPress={() => add(p)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{p.name}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>
                  {t('purchases.inStock', { n: (p.stockMilli / 1000).toFixed(2) })} · {formatMoney(p.costMinor || p.priceMinor, currency)}
                </Text>
              </View>
              <Ionicons name="add-circle" size={22} color={theme.primary} />
            </Row>
          </Card>
        ))}

        {lines.length > 0 ? (
          <>
            <SectionTitle title={t('purchases.orderLines')} icon="list-outline" />
            {lines.map((l) => (
              <Card key={l.key} style={{ gap: 8 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }}>{l.name}</Text>
                  <IconButton icon="close-circle" size={16} onPress={() => setLines((prev) => prev.filter((x) => x.key !== l.key))} />
                </Row>
                <Row gap={8}>
                  <View style={{ flex: 1 }}>
                    <Field label={t('common.qty')} value={l.qty} onChangeText={(v) => patch(l.key, 'qty', v)} keyboardType="decimal-pad" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label={t('purchases.unitCost')} value={l.cost} onChangeText={(v) => patch(l.key, 'cost', v)} keyboardType="decimal-pad" />
                  </View>
                </Row>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Badge tone="neutral" label={l.unit} />
                  <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(lineTotal(l), currency)}</Text>
                </Row>
              </Card>
            ))}
          </>
        ) : (
          <EmptyState icon="cube-outline" title={t('purchases.noLines')} body={t('purchases.noLinesBody')} />
        )}
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.surface, gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('purchases.total')}</Text>
          <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(total, currency)}</Text>
        </Row>
        <Row gap={8}>
          <Button compact title={t('purchases.saveDraft')} variant="secondary" onPress={() => save('draft')} loading={busy} disabled={busy || lines.length === 0} style={{ flex: 1 }} />
          <Button compact title={t('purchases.markOrdered')} onPress={() => save('ordered')} loading={busy} disabled={busy || lines.length === 0} style={{ flex: 1 }} />
        </Row>
      </View>
    </Screen>
  );
}

function PressableChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderRelease={onPress}
      style={{
        paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1,
        borderColor: selected ? theme.primary : theme.border,
        backgroundColor: selected ? theme.primarySoft : theme.surfaceAlt,
      }}
    >
      <Text style={{ fontSize: 12, fontWeight: '700', color: selected ? theme.primary : theme.textSoft }}>{label}</Text>
    </View>
  );
}
