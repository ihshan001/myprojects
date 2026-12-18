/**
 * Stock history — every movement for a product, in order.
 *
 * When a count disagrees with the shelf, this is the only way to find out why:
 * a sale, a receive, a wastage entry or a manual adjustment, each with a time.
 */

import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listProducts } from '../src/db/repositories';
import { Badge, Card, EmptyState, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { runAction } from '../src/lib/runAction';
import { useAppStore } from '../src/state/useAppStore';
import type { Product } from '../src/core/types';

interface Movement {
  id: string;
  kind: string;
  qtyMilli: number;
  note: string | null;
  createdAt: string;
}

interface RawMovement {
  id: string; delta_milli: number; reason: string | null; note: string | null; created_at: string;
}

async function fetchMovements(db: Awaited<ReturnType<typeof getDatabase>>, productId: string): Promise<Movement[]> {
  const found = await db.all<RawMovement>(
    'SELECT id, delta_milli, reason, note, created_at FROM stock_movement WHERE product_id = ? ORDER BY created_at DESC LIMIT 100',
    productId,
  );
  return found.map((f) => ({
    id: f.id,
    kind: f.reason ?? 'adjustment',
    qtyMilli: Number(f.delta_milli),
    note: f.note,
    createdAt: f.created_at,
  }));
}

export default function StockHistoryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [rows, setRows] = useState<Movement[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    await runAction(async () => {
      const db = await getDatabase();
      setProducts(await listProducts(db, { businessId: business.id }));
      if (selected) {
        setRows(await fetchMovements(db, selected));
      }
    }, { onError: setErr });
  }, [business, selected]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const pick = async (id: string) => {
    setSelected(id);
    const db = await getDatabase();
    setRows(await fetchMovements(db, id));
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('stockHistory.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('stockHistory.intro')}</Text>

        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('stockHistory.pick')}</Text>
          <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
            {products.map((p) => (
              <Pressable key={p.id} onPress={() => void pick(p.id)}
                style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, gap: 8 }}>
                <Text style={{ fontSize: 13, color: selected === p.id ? theme.primary : theme.text, flex: 1, fontWeight: selected === p.id ? '800' : '400' }} numberOfLines={1}>
                  {p.name}
                </Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{(p.stockMilli / 1000).toFixed(0)}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Card>

        {!selected ? null : rows.length === 0 ? (
          <EmptyState icon="time-outline" title={t('stockHistory.none')} body={t('stockHistory.noneBody')} />
        ) : rows.map((m) => (
          <Card key={m.id}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{t(`stockHistory.kind.${m.kind}`, m.kind)}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{m.createdAt.slice(0, 16).replace('T', ' ')}</Text>
                {m.note ? <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={1}>{m.note}</Text> : null}
              </View>
              <Badge tone={m.qtyMilli >= 0 ? 'success' : 'danger'} label={`${m.qtyMilli >= 0 ? '+' : ''}${(m.qtyMilli / 1000).toFixed(2)}`} />
            </Row>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
