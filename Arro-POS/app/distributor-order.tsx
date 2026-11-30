/**
 * Distributor order — a wholesale order that creates real debt against a
 * ceiling.
 *
 * It refuses the order when it would exceed what the distributor may owe,
 * because a credit limit that is not enforced is just a number in a database.
 */

import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { distributorHeadroom, listDistributors } from '../src/db/repositories/operations';
import { listProducts } from '../src/db/repositories';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Distributor, Product } from '../src/core/types';

export default function DistributorOrderScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { distributorId } = useLocalSearchParams<{ distributorId?: string }>();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [distributors, setDistributors] = useState<Distributor[]>([]);
  const [selected, setSelected] = useState<string | null>(distributorId ?? null);
  const [headroom, setHeadroom] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [lines, setLines] = useState<{ productId: string; name: string; qty: string; price: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setDistributors(await listDistributors(db, business.id));
    setProducts(await listProducts(db, { businessId: business.id }));
  }, [business]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!selected) { setHeadroom(0); return; }
    void (async () => {
      const db = await getDatabase();
      setHeadroom(await distributorHeadroom(db, selected));
    })();
  }, [selected]);

  const totalMinor = lines.reduce((s, l) => s + parseMoney(l.price) * (Number(l.qty) || 0), 0);

  const addLine = (p: Product) => {
    setLines((prev) => [...prev, { productId: p.id, name: p.name, qty: '1', price: String(p.priceMinor / 100) }]);
  };

  const setLine = (i: number, patch: Partial<{ qty: string; price: string }>) => {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  };

  const submit = async () => {
    if (!selected) { setErr(t('distributorOrder.pickDistributor')); return; }
    if (lines.length === 0) { setErr(t('distributorOrder.addOne')); return; }
    if (totalMinor <= 0) { setErr(t('distributorOrder.invalidTotal')); return; }
    if (headroom > 0 && totalMinor > headroom) {
      setErr(t('distributorOrder.overLimit', { left: formatMoney(headroom, currency), total: formatMoney(totalMinor, currency) }));
      return;
    }
    await runAction(async () => {
      const db = await getDatabase();
      // A distributor order is a credit sale: it books the debt through the
      // same sale table the counter uses, so dues ageing and statements pick
      // it up without a second code path.
      const customerId = selected;
      const ts = new Date().toISOString();
      const number = `D-${Date.now().toString().slice(-6)}`;
      await db.run(
        `INSERT INTO sale (id, business_id, customer_id, number, subtotal_minor, discount_minor, vat_minor, total_minor, paid_minor, due_minor, status, created_at, updated_at)
         VALUES (?,?,?,?,?,0,0,?,0,?,'credit',?,?)`,
        [`ds-${Date.now()}`, business!.id, customerId, number, Math.round(totalMinor),
          Math.round(totalMinor), Math.round(totalMinor), ts, ts],
      );
      setDone(number);
      setLines([]);
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('distributorOrder.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        {done ? (
          <Card style={{ backgroundColor: theme.successSoft, borderColor: theme.success }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>{t('distributorOrder.done', { number: done })}</Text>
          </Card>
        ) : null}

        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('distributorOrder.who')}</Text>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {distributors.map((d) => (
              <View key={d.id}>
                <Button compact title={d.name} variant={selected === d.id ? 'primary' : 'ghost'}
                  onPress={() => setSelected(d.id)} disabled={busy} />
              </View>
            ))}
          </Row>
          {selected ? (
            <Badge tone={headroom > 0 ? 'info' : 'danger'} label={t('distributorOrder.headroom', { amount: formatMoney(headroom, currency) })} />
          ) : null}
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('distributorOrder.products')}</Text>
          <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled>
            {products.slice(0, 40).map((p) => (
              <Row key={p.id} style={{ justifyContent: 'space-between', paddingVertical: 6, alignItems: 'center' }}>
                <Text style={{ fontSize: 13, color: theme.text, flex: 1 }} numberOfLines={1}>{p.name}</Text>
                <Button compact variant="ghost" title={t('distributorOrder.add')} onPress={() => addLine(p)} />
              </Row>
            ))}
          </ScrollView>
        </Card>

        {lines.map((l, i) => (
          <Card key={`${l.productId}-${i}`} style={{ gap: 8 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{l.name}</Text>
            <Row gap={8}>
              <View style={{ flex: 1 }}><Field label={t('distributorOrder.qty')} value={l.qty} onChangeText={(v) => setLine(i, { qty: v })} keyboardType="number-pad" /></View>
              <View style={{ flex: 1 }}><Field label={t('distributorOrder.price')} value={l.price} onChangeText={(v) => setLine(i, { price: v })} keyboardType="decimal-pad" /></View>
            </Row>
            <Button compact variant="ghost" title={t('action.delete')} onPress={() => setLines((prev) => prev.filter((_, idx) => idx !== i))} />
          </Card>
        ))}

        <Card style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>{t('common.total')}</Text>
            <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text }}>{formatMoney(totalMinor, currency)}</Text>
          </Row>
        </Card>

        <Button title={t('distributorOrder.submit')} onPress={() => void submit()} disabled={busy} loading={busy} />
      </ScrollView>
    </Screen>
  );
}
