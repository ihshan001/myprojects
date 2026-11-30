/** Wastage — stock that was thrown away, spoiled or broken. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listWastage, recordWastage } from '../src/db/repositories/stock';
import { listProducts } from '../src/db/repositories';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Product, Wastage } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
const REASONS = ['expired', 'damaged', 'stolen', 'other'];

export default function WastageScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [rows, setRows] = useState<Wastage[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState<string | null>(null);
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('expired');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setRows(await listWastage(db, business.id));
    setProducts(await listProducts(db, { businessId: business.id, limit: 300 }));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const product = products.find((p) => p.id === productId) ?? null;
  const totalLoss = rows.reduce((s, r) => s + r.costMinor, 0);

  const submit = async () => {
    if (!business || !product || !qty) return;
    await runAction(async () => {
      const db = await getDatabase();
      const qtyMilli = Math.round(parseMoney(qty) * 1000);
      await recordWastage(db, {
        businessId: business.id, productId: product.id, name: product.name,
        qtyMilli, costMinor: Math.round((product.costMinor * qtyMilli) / 1000), reason,
      });
      setQty(''); setProductId(null);
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('wastage.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 4 }}>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('wastage.totalLoss')}</Text>
          <Text style={{ fontSize: 24, fontWeight: '900', color: totalLoss > 0 ? theme.danger : theme.text, fontVariant: ['tabular-nums'] }}>
            {formatMoney(totalLoss, currency)}
          </Text>
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('wastage.record')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {products.slice(0, 40).map((p) => (
              <Chip key={p.id} label={p.name} selected={productId === p.id} onPress={() => setProductId(p.id)} />
            ))}
          </ScrollView>
          <Field label={t('common.qty')} value={qty} onChangeText={setQty} keyboardType="decimal-pad" />
          <Row gap={8}>
            {REASONS.map((r) => (
              <Chip key={r} label={t(`wastage.reason.${r}`)} selected={reason === r} onPress={() => setReason(r)} />
            ))}
          </Row>
          <Button title={t('wastage.save')} onPress={submit} loading={busy} disabled={busy || !productId || !qty} icon="trash-outline" />
        </Card>

        {rows.length === 0 ? (
          <EmptyState icon="trash-outline" title={t('wastage.empty')} />
        ) : (
          rows.map((r) => (
            <Card key={r.id} style={{ padding: spacing.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{r.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {(r.qtyMilli / 1000).toFixed(2)} · {t(`wastage.reason.${r.reason ?? 'other'}`)} · {formatDate(r.createdAt)}
                  </Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: '800', color: theme.danger, fontVariant: ['tabular-nums'] }}>
                  {formatMoney(r.costMinor, currency)}
                </Text>
              </Row>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
