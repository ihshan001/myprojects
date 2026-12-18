/** Expiry — batches that are about to go off, soonest first. */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../src/db';
import { listBatches } from '../src/db/repositories/stock';
import { listProducts } from '../src/db/repositories';
import { parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen, SectionTitle } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Batch, Product } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
const WINDOWS = [7, 30, 90];

export default function ExpiryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [batches, setBatches] = useState<Batch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [window, setWindow] = useState(30);
  const [productId, setProductId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [expiry, setExpiry] = useState('');
  const [qty, setQty] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setBatches(await listBatches(db, business.id));
    setProducts(await listProducts(db, { businessId: business.id, limit: 300 }));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const rows = useMemo(() => {
    const now = Date.now();
    return batches
      .filter((b) => b.expiryAt && b.qtyMilli > 0)
      .map((b) => ({
        batch: b,
        productName: products.find((p) => p.id === b.productId)?.name ?? '—',
        daysLeft: Math.ceil((new Date(b.expiryAt!).getTime() - now) / 86_400_000),
      }))
      .filter((r) => r.daysLeft <= window)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [batches, products, window]);

  const submit = async () => {
    if (!business || !productId || !qty) return;
    await runAction(async () => {
      const db = await getDatabase();
      const { saveBatch } = await import('../src/db/repositories/stock');
      await saveBatch(db, {
        businessId: business.id,
        productId,
        code: code.trim() || undefined,
        expiryAt: expiry ? new Date(expiry).toISOString() : undefined,
        qtyMilli: Math.round(parseMoney(qty) * 1000),
      });
      setCode(''); setExpiry(''); setQty(''); setProductId(null);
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
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('expiry.title')}</Text>
        <IconButton icon="trash-outline" onPress={() => router.push('/wastage')} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 8 }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        {WINDOWS.map((w) => (
          <Chip key={w} label={t('expiry.within', { n: w })} selected={window === w} onPress={() => setWindow(w)} />
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        {rows.length === 0 ? (
          <EmptyState icon="hourglass-outline" title={t('expiry.empty')} body={t('expiry.emptyBody')} />
        ) : (
          rows.map((r) => {
            const expired = r.daysLeft < 0;
            return (
              <Card key={r.batch.id} style={{ gap: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>{r.productName}</Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted }}>
                      {r.batch.code ? `${r.batch.code} · ` : ''}{r.batch.expiryAt ? formatDate(r.batch.expiryAt) : ''}
                    </Text>
                  </View>
                  <Badge
                    tone={expired ? 'danger' : r.daysLeft <= 7 ? 'warning' : 'info'}
                    label={expired ? t('expiry.expired') : t('expiry.daysLeft', { n: r.daysLeft })}
                  />
                </Row>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>{(r.batch.qtyMilli / 1000).toFixed(2)} {t('expiry.units')}</Text>
                  <Ionicons name="time-outline" size={14} color={theme.textMuted} />
                </Row>
              </Card>
            );
          })
        )}

        <SectionTitle title={t('expiry.addBatch')} icon="add-circle-outline" />
        <Card style={{ gap: 10 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {products.slice(0, 40).map((p) => (
              <Chip key={p.id} label={p.name} selected={productId === p.id} onPress={() => setProductId(p.id)} />
            ))}
          </ScrollView>
          <Row gap={8}>
            <View style={{ flex: 1 }}><Field label={t('expiry.batchCode')} value={code} onChangeText={setCode} placeholder="L2401" /></View>
            <View style={{ flex: 1 }}><Field label={t('expiry.qty')} value={qty} onChangeText={setQty} keyboardType="decimal-pad" /></View>
          </Row>
          <Field label={t('expiry.expiryDate')} value={expiry} onChangeText={setExpiry} placeholder="2026-12-31" hint={t('expiry.dateHint')} />
          <Button title={t('expiry.saveBatch')} onPress={submit} loading={busy} disabled={busy || !productId || !qty} icon="checkmark-circle-outline" />
        </Card>
      </ScrollView>
    </Screen>
  );
}
