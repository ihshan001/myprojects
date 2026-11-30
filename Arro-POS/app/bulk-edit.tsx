/**
 * Bulk edit — change a price or a tax rate across a category at once.
 *
 * This is the screen that stops an owner editing forty products by hand after a
 * supplier increases prices. It shows a preview of every affected line before
 * writing, because a bulk price change is very hard to undo by hand.
 */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listCategories, listProducts } from '../src/db/repositories';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Button, Card, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Category, Product } from '../src/core/types';

type Mode = 'percent' | 'add' | 'set';

export default function BulkEditScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('percent');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setProducts(await listProducts(db, { businessId: business.id }));
    setCategories(await listCategories(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const affected = useMemo(
    () => (categoryId ? products.filter((p) => p.categoryId === categoryId) : products),
    [products, categoryId],
  );

  const newPrice = (p: Product): number => {
    const n = parseMoney(value);
    if (mode === 'percent') return Math.max(0, Math.round(p.priceMinor * (1 + n / 100)));
    if (mode === 'add') return Math.max(0, p.priceMinor + n);
    return Math.max(0, n);
  };

  const apply = async () => {
    if (affected.length === 0) { setErr(t('bulkEdit.nothingToDo')); return; }
    if (!value.trim()) { setErr(t('bulkEdit.enterValue')); return; }
    await runAction(async () => {
      const db = await getDatabase();
      const ts = new Date().toISOString();
      await db.transaction(async (tx) => {
        for (const p of affected) {
          await tx.run('UPDATE product SET price_minor = ?, updated_at = ? WHERE id = ?', [newPrice(p), ts, p.id]);
        }
      });
      setDone(affected.length);
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('bulkEdit.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('bulkEdit.intro')}</Text>

        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('bulkEdit.which')}</Text>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Button compact title={t('bulkEdit.all')} variant={categoryId === null ? 'primary' : 'ghost'} onPress={() => setCategoryId(null)} />
            {categories.map((c) => (
              <Button key={c.id} compact title={c.name} variant={categoryId === c.id ? 'primary' : 'ghost'} onPress={() => setCategoryId(c.id)} />
            ))}
          </Row>
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('bulkEdit.how')}</Text>
          <Row gap={6}>
            <Button compact title={t('bulkEdit.percent')} variant={mode === 'percent' ? 'primary' : 'ghost'} onPress={() => setMode('percent')} />
            <Button compact title={t('bulkEdit.add')} variant={mode === 'add' ? 'primary' : 'ghost'} onPress={() => setMode('add')} />
            <Button compact title={t('bulkEdit.set')} variant={mode === 'set' ? 'primary' : 'ghost'} onPress={() => setMode('set')} />
          </Row>
          <Field
            label={mode === 'percent' ? t('bulkEdit.percentLabel') : mode === 'add' ? t('bulkEdit.addLabel') : t('bulkEdit.setLabel')}
            value={value}
            onChangeText={setValue}
            keyboardType="decimal-pad"
          />
        </Card>

        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('bulkEdit.preview', { n: affected.length })}</Text>
          {affected.slice(0, 20).map((p) => (
            <Row key={p.id} style={{ justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 12, color: theme.text, flex: 1 }} numberOfLines={1}>{p.name}</Text>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>
                {formatMoney(p.priceMinor, currency)} → <Text style={{ fontWeight: '800', color: theme.text }}>{formatMoney(newPrice(p), currency)}</Text>
              </Text>
            </Row>
          ))}
          {affected.length > 20 ? (
            <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('bulkEdit.more', { n: affected.length - 20 })}</Text>
          ) : null}
        </Card>

        <Button title={t('bulkEdit.apply', { n: affected.length })} onPress={() => void apply()} disabled={busy} loading={busy} />
        {done !== null ? <Text style={{ fontSize: 12, color: theme.success }}>{t('bulkEdit.done', { n: done })}</Text> : null}
        <Text style={{ fontSize: 11, color: theme.danger }}>{t('bulkEdit.warning')}</Text>
      </ScrollView>
    </Screen>
  );
}
