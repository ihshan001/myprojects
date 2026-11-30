/** New estimate / challan / invoice. */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../../src/db';
import { createDocument } from '../../src/db/repositories/documents';
import { listProducts } from '../../src/db/repositories';
import { formatMoney, parseMoney } from '../../src/core/money';
import { useAppStore } from '../../src/state/useAppStore';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen, SectionTitle } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';
import type { DocumentKind, Product, Unit } from '../../src/core/types';

import { runAction } from '../../src/lib/runAction';
interface Line { key: string; productId: string | null; name: string; unit: Unit; qty: string; price: string }

export default function NewDocumentScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { kind: kindParam } = useLocalSearchParams<{ kind?: string }>();
  const kind = (kindParam as DocumentKind) ?? 'estimate';
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState('');
  const [customer, setCustomer] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    void (async () => {
      if (!business) return;
      const db = await getDatabase();
      setProducts(await listProducts(db, { businessId: business.id, limit: 300 }));
    })();
  }, [business]));

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = products.filter((p) => !lines.some((l) => l.productId === p.id));
    if (!q) return base.slice(0, 5);
    return base.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 7);
  }, [products, query, lines]);

  const add = (p: Product) => {
    setLines((prev) => [...prev, {
      key: p.id, productId: p.id, name: p.name, unit: p.unit, qty: '1', price: (p.priceMinor / 100).toString(),
    }]);
    setQuery('');
  };

  const total = lines.reduce(
    (s, l) => s + Math.round((parseMoney(l.price) * Math.round(parseMoney(l.qty) * 1000)) / 1000), 0,
  );

  const save = async () => {
    if (!business || lines.length === 0) return;
    await runAction(async () => {
      const db = await getDatabase();
      const doc = await createDocument(db, {
        businessId: business.id,
        kind,
        customerName: customer.trim() || null,
        validUntil: validUntil ? new Date(validUntil).toISOString() : null,
        note: note.trim() || null,
        items: lines.map((l) => ({
          productId: l.productId,
          name: l.name,
          unit: l.unit,
          qtyMilli: Math.max(1, Math.round(parseMoney(l.qty) * 1000)),
          unitPriceMinor: parseMoney(l.price),
        })),
      });
      router.replace(`/document/${doc.id}`);
    }, {
      setBusy,
      onError: setErr,
    });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t(`documents.new.${kind}`)}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + 110 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Field label={t('documents.customer')} value={customer} onChangeText={setCustomer} placeholder={t('documents.customerPlaceholder')} />
          {kind === 'estimate' ? (
            <Field label={t('documents.validUntil')} value={validUntil} onChangeText={setValidUntil} placeholder="2026-12-31" />
          ) : null}
        </Card>

        <SectionTitle title={t('documents.items')} icon="cube-outline" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, paddingHorizontal: 12, backgroundColor: theme.surface }}>
          <Ionicons name="search" size={18} color={theme.textMuted} />
          <TextInput value={query} onChangeText={setQuery} placeholder={t('products.searchPlaceholder')} placeholderTextColor={theme.textMuted} style={{ flex: 1, paddingVertical: 10, color: theme.text }} />
        </View>
        {results.map((p) => (
          <Card key={p.id} style={{ padding: spacing.md }} onPress={() => add(p)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }}>{p.name}</Text>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>{formatMoney(p.priceMinor, currency)}</Text>
            </Row>
          </Card>
        ))}

        {lines.length === 0 ? (
          <EmptyState icon="document-text-outline" title={t('documents.noItems')} />
        ) : (
          lines.map((l) => (
            <Card key={l.key} style={{ gap: 8 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }}>{l.name}</Text>
                <IconButton icon="close-circle" size={16} onPress={() => setLines((prev) => prev.filter((x) => x.key !== l.key))} />
              </Row>
              <Row gap={8}>
                <View style={{ flex: 1 }}>
                  <Field label={t('common.qty')} value={l.qty} onChangeText={(v) => setLines((prev) => prev.map((x) => (x.key === l.key ? { ...x, qty: v } : x)))} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label={t('documents.price')} value={l.price} onChangeText={(v) => setLines((prev) => prev.map((x) => (x.key === l.key ? { ...x, price: v } : x)))} keyboardType="decimal-pad" />
                </View>
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <Badge tone="neutral" label={l.unit} />
                <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                  {formatMoney(Math.round((parseMoney(l.price) * Math.round(parseMoney(l.qty) * 1000)) / 1000), currency)}
                </Text>
              </Row>
            </Card>
          ))
        )}

        <Field label={t('common.notes')} value={note} onChangeText={setNote} placeholder={t('documents.notePlaceholder')} />
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.surface, gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('documents.total')}</Text>
          <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(total, currency)}</Text>
        </Row>
        <Button title={t('documents.save')} onPress={save} loading={busy} disabled={busy || lines.length === 0} icon="checkmark-circle-outline" />
      </View>
    </Screen>
  );
}
