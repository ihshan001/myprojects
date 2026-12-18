/** Recurring bills — standing orders that create a sale on a schedule. */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  deleteRecurring, listRecurring, markRecurringRun, saveRecurring,
} from '../src/db/repositories/documents';
import { listProducts } from '../src/db/repositories';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Product, RecurringFrequency, RecurringInvoice } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
const FREQ: RecurringFrequency[] = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly'];

export default function RecurringScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [rows, setRows] = useState<RecurringInvoice[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customer, setCustomer] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [lines, setLines] = useState<{ product: Product; qty: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setRows(await listRecurring(db, business.id));
    setProducts(await listProducts(db, { businessId: business.id, limit: 200 }));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const total = useMemo(
    () => lines.reduce((s, l) => s + Math.round((l.product.priceMinor * parseMoney(l.qty) * 1000) / 1000), 0),
    [lines],
  );

  const add = (p: Product) => {
    if (lines.some((l) => l.product.id === p.id)) return;
    setLines((prev) => [...prev, { product: p, qty: '1' }]);
  };

  const save = async () => {
    if (!business || lines.length === 0) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveRecurring(db, {
        businessId: business.id,
        customerName: customer.trim() || null,
        frequency,
        payload: JSON.stringify(lines.map((l) => ({
          productId: l.product.id,
          name: l.product.name,
          unit: l.product.unit,
          qtyMilli: Math.round(parseMoney(l.qty) * 1000),
          unitPriceMinor: l.product.priceMinor,
        }))),
        totalMinor: total,
        nextRunAt: new Date().toISOString(),
      });
      setLines([]); setCustomer('');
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
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('recurring.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('recurring.new')}</Text>
          <Field label={t('documents.customer')} value={customer} onChangeText={setCustomer} placeholder={t('documents.customerPlaceholder')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {FREQ.map((f) => (
              <Chip key={f} label={t(`recurring.freq.${f}`)} selected={frequency === f} onPress={() => setFrequency(f)} />
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {products.map((p) => (
              <Chip key={p.id} label={p.name} selected={lines.some((l) => l.product.id === p.id)} onPress={() => add(p)} />
            ))}
          </ScrollView>
          {lines.map((l, idx) => (
            <Row key={l.product.id} gap={8}>
              <Text style={{ flex: 1, fontSize: 13, color: theme.text }} numberOfLines={1}>{l.product.name}</Text>
              <Field label="" value={l.qty} onChangeText={(v) => setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, qty: v } : x)))} keyboardType="decimal-pad" />
            </Row>
          ))}
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('documents.total')}</Text>
            <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{formatMoney(total, currency)}</Text>
          </Row>
          <Button title={t('recurring.save')} onPress={save} loading={busy} disabled={busy || lines.length === 0} icon="repeat-outline" />
        </Card>

        {rows.length === 0 ? (
          <EmptyState icon="repeat-outline" title={t('recurring.empty')} body={t('recurring.emptyBody')} />
        ) : (
          rows.map((r) => (
            <Card key={r.id} style={{ padding: spacing.md, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{r.customerName ?? t('common.walkIn')}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {t(`recurring.freq.${r.frequency}`)} · {t('recurring.runs', { n: r.runs })}{r.nextRunAt ? ` · ${formatDate(r.nextRunAt)}` : ''}
                  </Text>
                </View>
                <Badge tone={r.active ? 'success' : 'neutral'} label={r.active ? t('recurring.active') : t('recurring.paused')} />
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <TextButtonInline label={t('recurring.runNow')} onPress={() => void (async () => {
                  const db = await getDatabase();
                  await markRecurringRun(db, r.id);
                  await load();
                })()} />
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(r.totalMinor, currency)}</Text>
                <TextButtonInline label={t('action.delete')} tone="danger" onPress={() => void (async () => {
                  const db = await getDatabase();
                  await deleteRecurring(db, r.id);
                  await load();
                })()} />
              </Row>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function TextButtonInline({ label, onPress, tone = 'primary' }: { label: string; onPress: () => void; tone?: 'primary' | 'danger' }) {
  const theme = useTheme();
  return (
    <Text
      onPress={onPress}
      style={{ fontSize: 12, fontWeight: '700', color: tone === 'danger' ? theme.danger : theme.primary }}
    >
      {label}
    </Text>
  );
}
