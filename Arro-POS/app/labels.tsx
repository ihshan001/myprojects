/**
 * Labels — print shelf labels for a selection of products.
 *
 * Rendered through the OS print service rather than ESC/POS, because a receipt
 * printer cannot feed label stock. A4 and the common label sheets both work;
 * print to PDF first to check the alignment before committing a sheet.
 */

import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listProducts } from '../src/db/repositories';
import { useAppStore } from '../src/state/useAppStore';
import { buildLabelsHtml, LABEL_SIZES, type LabelSize } from '../src/lib/labels';
import { printHtml } from '../src/lib/printing';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Product } from '../src/core/types';

export default function LabelsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [size, setSize] = useState<LabelSize>('38x25');
  const [copies, setCopies] = useState(1);
  const [showPrice, setShowPrice] = useState(true);
  const [showName, setShowName] = useState(true);
  const [showSku, setShowSku] = useState(false);
  const [showBarcode, setShowBarcode] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setProducts(await listProducts(db, { businessId: business.id }));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const print = async () => {
    const chosen = products.filter((p) => selected.has(p.id));
    if (chosen.length === 0) { setErr(t('labels.pickOne')); return; }

    await runAction(async () => {
      const html = buildLabelsHtml(
        chosen.map((p) => ({
          name: p.name, priceMinor: p.priceMinor, currency,
          barcode: p.barcode, sku: p.sku,
        })),
        { size, copies, showPrice, showName, showSku, showBarcode, shopName: business?.name },
      );
      const result = await printHtml(html, size === 'a4' ? 'a4' : '58');
      if (!result.ok) throw new Error(result.error ?? t('labels.printFailed'));
      setInfo(t('labels.sent'));
    }, { setBusy, onError: setErr });
  };

  const allVisible = products.length > 0 && products.every((p) => selected.has(p.id));

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('labels.title')}</Text>
        {selected.size > 0 ? <Badge label={String(selected.size)} tone="primary" /> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        {info ? <Text style={{ fontSize: 12, color: theme.success }}>{info}</Text> : null}

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('labels.size')}</Text>
          {(['38x25', '50x30', '58x40', 'a4'] as LabelSize[]).map((s) => (
            <Pressable key={s} onPress={() => setSize(s)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
              accessibilityRole="radio" accessibilityState={{ selected: size === s }}>
              <Ionicons name={size === s ? 'radio-button-on' : 'radio-button-off'} size={20} color={size === s ? theme.primary : theme.textMuted} />
              <Text style={{ fontSize: 14, color: theme.text }}>{LABEL_SIZES[s].label}</Text>
            </Pressable>
          ))}
        </Card>

        <Card style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 14, color: theme.text }}>{t('labels.copies')}</Text>
            <Row gap={12} style={{ alignItems: 'center' }}>
              <IconButton icon="remove-circle-outline" onPress={() => setCopies((c) => Math.max(1, c - 1))} />
              <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>{copies}</Text>
              <IconButton icon="add-circle-outline" onPress={() => setCopies((c) => Math.min(50, c + 1))} />
            </Row>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}><Text style={{ fontSize: 14, color: theme.text }}>{t('labels.showName')}</Text><Switch value={showName} onValueChange={setShowName} /></Row>
          <Row style={{ justifyContent: 'space-between' }}><Text style={{ fontSize: 14, color: theme.text }}>{t('labels.showPrice')}</Text><Switch value={showPrice} onValueChange={setShowPrice} /></Row>
          <Row style={{ justifyContent: 'space-between' }}><Text style={{ fontSize: 14, color: theme.text }}>{t('labels.showSku')}</Text><Switch value={showSku} onValueChange={setShowSku} /></Row>
          <Row style={{ justifyContent: 'space-between' }}><Text style={{ fontSize: 14, color: theme.text }}>{t('labels.showBarcode')}</Text><Switch value={showBarcode} onValueChange={setShowBarcode} /></Row>
        </Card>

        <Card style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('labels.products')}</Text>
            <Pressable onPress={() => setSelected(allVisible ? new Set() : new Set(products.map((p) => p.id)))}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.primary }}>
                {allVisible ? t('labels.clear') : t('labels.selectAll')}
              </Text>
            </Pressable>
          </Row>
          {products.length === 0 ? (
            <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('labels.noProducts')}</Text>
          ) : products.map((p) => {
            const on = selected.has(p.id);
            return (
              <Pressable key={p.id} onPress={() => toggle(p.id)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={20} color={on ? theme.primary : theme.textMuted} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, color: theme.text }} numberOfLines={1}>{p.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{p.barcode ?? p.sku ?? '—'}</Text>
                </View>
              </Pressable>
            );
          })}
        </Card>

        <Button title={t('labels.print')} onPress={() => void print()} disabled={busy} loading={busy} />
      </ScrollView>
    </Screen>
  );
}
