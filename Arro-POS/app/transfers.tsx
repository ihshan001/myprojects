/** Stock transfers — moving stock out to another shop, van or branch. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { createTransfer, listTransfers } from '../src/db/repositories/stock';
import { listProducts } from '../src/db/repositories';
import { parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Product, StockTransfer } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
export default function TransfersScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [rows, setRows] = useState<StockTransfer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [dest, setDest] = useState('');
  const [lines, setLines] = useState<{ product: Product; qty: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setRows(await listTransfers(db, business.id));
    setProducts(await listProducts(db, { businessId: business.id, limit: 300 }));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = (p: Product) => {
    if (lines.some((l) => l.product.id === p.id)) return;
    setLines((prev) => [...prev, { product: p, qty: '1' }]);
  };

  const send = async () => {
    if (!business || lines.length === 0) return;
    await runAction(async () => {
      const db = await getDatabase();
      await createTransfer(db, {
        businessId: business.id,
        toPlace: dest.trim() || undefined,
        items: lines.map((l) => ({
          productId: l.product.id,
          name: l.product.name,
          qtyMilli: Math.round(parseMoney(l.qty) * 1000),
        })),
      });
      setLines([]); setDest('');
      await load();
    }, {
      setBusy,
      onError: setErr,
    });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('transfers.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + 100 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Field label={t('transfers.destination')} value={dest} onChangeText={setDest} placeholder={t('transfers.destinationPlaceholder')} />
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('transfers.pickProducts')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {products.map((p) => (
              <Chip key={p.id} label={p.name} selected={lines.some((l) => l.product.id === p.id)} onPress={() => add(p)} />
            ))}
          </ScrollView>
          {lines.map((l, idx) => (
            <Row key={l.product.id} gap={8}>
              <Text style={{ flex: 1, fontSize: 13, color: theme.text }} numberOfLines={1}>{l.product.name}</Text>
              <Field
                label=""
                value={l.qty}
                onChangeText={(v) => setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, qty: v } : x)))}
                keyboardType="decimal-pad"
              />
            </Row>
          ))}
          <Button title={t('transfers.send')} onPress={send} loading={busy} disabled={busy || lines.length === 0} icon="swap-horizontal-outline" />
        </Card>

        {rows.length === 0 ? (
          <EmptyState icon="swap-horizontal-outline" title={t('transfers.empty')} />
        ) : (
          rows.map((r) => (
            <Card key={r.id} style={{ padding: spacing.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{r.fromPlace ?? t('transfers.thisShop')} → {r.toPlace ?? '—'}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('transfers.items', { n: r.totalItems })} · {formatDate(r.createdAt)}</Text>
                </View>
              </Row>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
