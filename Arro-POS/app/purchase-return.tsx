/**
 * Return goods to a supplier — damaged, wrong item, or simply not selling.
 *
 * Both halves happen in one transaction: the stock leaves the shelf and the
 * amount you owe that supplier drops by the same value. Doing only one of them
 * is worse than doing neither, because then the books and the shelf disagree.
 */

import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { createPurchaseReturn } from '../src/db/repositories/stock';
import { listProducts } from '../src/db/repositories';
import { listSuppliers } from '../src/db/repositories/procurement';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Product, Supplier } from '../src/core/types';

export default function PurchaseReturnScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { supplierId } = useLocalSearchParams<{ supplierId?: string }>();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [supplier, setSupplier] = useState<string | null>(supplierId ?? null);
  const [product, setProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setSuppliers(await listSuppliers(db, business.id));
    setProducts(await listProducts(db, { businessId: business.id }));
  }, [business]);

  useEffect(() => { void load(); }, [load]);

  const qtyMilli = Math.round((Number(qty) || 0) * 1000);
  const refundMinor = product ? Math.round((product.costMinor * qtyMilli) / 1000) : 0;

  const submit = async () => {
    if (!business) return;
    if (!product) { setErr(t('purchaseReturn.pickProduct')); return; }
    if (qtyMilli <= 0) { setErr(t('purchaseReturn.qtyRequired')); return; }
    if (qtyMilli > product.stockMilli) {
      setErr(t('purchaseReturn.notEnough', { have: (product.stockMilli / 1000).toFixed(2) }));
      return;
    }
    await runAction(async () => {
      const db = await getDatabase();
      const result = await createPurchaseReturn(db, {
        businessId: business.id,
        supplierId: supplier,
        reason: reason.trim() || null,
        items: [{ productId: product.id, name: product.name, qtyMilli, unitCostMinor: product.costMinor }],
      });
      setDone(result.number);
      setQty(''); setProduct(null);
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('purchaseReturn.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        {done ? (
          <Card style={{ backgroundColor: theme.successSoft, borderColor: theme.success }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>{t('purchaseReturn.done', { number: done })}</Text>
          </Card>
        ) : null}

        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('purchaseReturn.supplier')}</Text>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {suppliers.map((s) => (
              <View key={s.id}>
                <Button compact title={s.name} variant={supplier === s.id ? 'primary' : 'ghost'} onPress={() => setSupplier(s.id)} />
              </View>
            ))}
          </Row>
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('purchaseReturn.product')}</Text>
          <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
            {products.map((p) => (
              <Row key={p.id} style={{ justifyContent: 'space-between', paddingVertical: 6, alignItems: 'center' }}>
                <Text style={{ fontSize: 13, color: product?.id === p.id ? theme.primary : theme.text, flex: 1, fontWeight: product?.id === p.id ? '800' : '400' }} numberOfLines={1}>
                  {p.name}
                </Text>
                <Text style={{ fontSize: 11, color: theme.textMuted, marginRight: 8 }}>{(p.stockMilli / 1000).toFixed(0)}</Text>
                <Button compact variant="ghost" title={t('purchaseReturn.choose')} onPress={() => setProduct(p)} />
              </Row>
            ))}
          </ScrollView>
        </Card>

        {product ? (
          <Card style={{ gap: 10 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{product.name}</Text>
            <Field label={t('purchaseReturn.qty')} value={qty} onChangeText={setQty} keyboardType="decimal-pad"
              hint={t('purchaseReturn.inStock', { n: (product.stockMilli / 1000).toFixed(2) })} />
            <Field label={t('purchaseReturn.reason')} value={reason} onChangeText={setReason} placeholder={t('purchaseReturn.reasonPlaceholder')} />
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13, color: theme.textSoft }}>{t('purchaseReturn.refund')}</Text>
              <Badge tone="info" label={formatMoney(refundMinor, currency)} />
            </Row>
            <Button title={t('purchaseReturn.submit')} onPress={() => void submit()} disabled={busy} loading={busy} />
          </Card>
        ) : null}

        <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('purchaseReturn.note')}</Text>
      </ScrollView>
    </Screen>
  );
}
