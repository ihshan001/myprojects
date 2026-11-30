/**
 * Product editor — create or edit a product with price, cost, VAT, unit and stock.
 * Shares one screen for new / edit so behaviour can never drift.
 */

import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'react-native';
import { getDatabase } from '../../src/db';
import { deleteProduct, getProduct, listStockMovements, saveProduct } from '../../src/db/repositories';
import { useAppStore } from '../../src/state/useAppStore';
import { formatRate, parseMoney } from '../../src/core/money';
import { Button, Card, Chip, Divider, Field, IconButton, KeyValue, Row, Screen, TextButton } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';
import { formatDateTime } from '../../src/lib/format';
import { LOOSE_UNITS, type StockMovement, type Unit } from '../../src/core/types';

const UNITS: Unit[] = ['pcs', 'kg', 'g', 'l', 'ml', 'pack', 'box', 'dozen', 'service'];
const VAT_RATES = [0, 500, 800, 1200, 1500, 1800];

export default function ProductEditor() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const categories = useAppStore((s) => s.categories);
  const reloadCatalog = useAppStore((s) => s.reloadCatalog);
  const isNew = id === 'new';

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [stock, setStock] = useState('0');
  const [lowStock, setLowStock] = useState('5');
  const [barcode, setBarcode] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState<Unit>('pcs');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [vatRate, setVatRate] = useState(business?.defaultVatRateBp ?? 1800);
  const [vatMode, setVatMode] = useState<'inclusive' | 'exclusive'>(business?.vatMode ?? 'inclusive');
  const [trackStock, setTrackStock] = useState(true);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (isNew || !id) return;
      const db = await getDatabase();
      const p = await getProduct(db, id);
      if (!p) return;
      setName(p.name);
      setPrice((p.priceMinor / 100).toString());
      setCost((p.costMinor / 100).toString());
      setStock((p.stockMilli / 1000).toString());
      setLowStock((p.lowStockMilli / 1000).toString());
      setBarcode(p.barcode ?? '');
      setSku(p.sku ?? '');
      setUnit(p.unit);
      setCategoryId(p.categoryId ?? null);
      setVatRate(p.vatRateBp);
      setVatMode(p.vatMode);
      setTrackStock(p.trackStock);
      setImageUri(p.imageUri ?? null);
      setNotes(p.notes ?? '');
      setMovements(await listStockMovements(db, p.id, 20));
    })();
  }, [id, isNew]);

  const margin = useMemo(() => {
    const p = parseMoney(price);
    const c = parseMoney(cost);
    if (p <= 0) return null;
    return Math.round(((p - c) / p) * 100);
  }, [price, cost]);

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsEditing: true, aspect: [1, 1] });
      if (!result.canceled && result.assets[0]?.uri) setImageUri(result.assets[0].uri);
    } catch (e) {
      setError(String(e));
    }
  };

  const save = async () => {
    if (!business) return;
    if (!name.trim()) { setError(t('products.nameField')); return; }
    setBusy(true);
    setError(null);
    try {
      const db = await getDatabase();
      await saveProduct(db, {
        id: isNew ? undefined : id,
        businessId: business.id,
        name: name.trim(),
        priceMinor: parseMoney(price),
        costMinor: parseMoney(cost),
        stockMilli: Math.round(Number(stock.replace(/[^\d.-]/g, '') || '0') * 1000),
        lowStockMilli: Math.round(Number(lowStock.replace(/[^\d.-]/g, '') || '0') * 1000),
        barcode: barcode.trim() || null,
        sku: sku.trim() || null,
        unit,
        categoryId,
        vatRateBp: vatRate,
        vatMode,
        trackStock,
        imageUri,
        notes: notes.trim() || null,
      });
      await reloadCatalog();
      router.back();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    const run = async () => {
      const db = await getDatabase();
      await deleteProduct(db, id);
      await reloadCatalog();
      router.back();
    };
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (typeof window !== 'undefined' && window.confirm(t('products.deleteConfirm'))) void run();
      return;
    }
    Alert.alert(t('products.deleteTitle'), t('products.deleteConfirm'), [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('action.delete'), style: 'destructive', onPress: () => void run() },
    ]);
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }} numberOfLines={1}>
          {isNew ? t('products.new') : t('products.edit')}
        </Text>
        {!isNew ? <IconButton icon="trash-outline" tone="danger" onPress={confirmDelete} label={t('action.delete')} /> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + 90 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: spacing.md }}>
          <Row gap={12}>
            <Pressable onPress={pickImage} style={{ width: 76, height: 76, borderRadius: radius.md, backgroundColor: theme.surfaceAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: theme.border }}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={{ width: '100%', height: '100%' }} />
              ) : (
                <Ionicons name="camera-outline" size={24} color={theme.textMuted} />
              )}
            </Pressable>
            <View style={{ flex: 1, gap: 4 }}>
              {imageUri ? <TextButton title={t('products.removeImage')} tone="danger" onPress={() => setImageUri(null)} /> : <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('products.addImage')}</Text>}
            </View>
          </Row>
          <Field label={t('products.nameField')} value={name} onChangeText={setName} placeholder="Samba Rice 5kg" autoFocus={isNew} />
          <Row gap={10}>
            <Field label={t('products.priceField')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" style={{ flex: 1 }} placeholder="0.00" />
            <Field label={t('products.costField')} value={cost} onChangeText={setCost} keyboardType="decimal-pad" style={{ flex: 1 }} placeholder="0.00" />
          </Row>
          {margin !== null ? (
            <Text style={{ fontSize: 12, color: margin >= 20 ? theme.success : margin >= 8 ? theme.warning : theme.danger }}>
              {t('products.margin')}: {margin}%
            </Text>
          ) : null}
          <Row gap={10}>
            <Field label={t('common.barcode')} value={barcode} onChangeText={setBarcode} style={{ flex: 1 }} placeholder="4791001000015" keyboardType="number-pad" />
            <Field label={t('common.sku')} value={sku} onChangeText={setSku} style={{ flex: 1 }} placeholder="SKU-001" autoCapitalize="characters" />
          </Row>
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('products.unitField')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {UNITS.map((u) => (
              <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(u)} />
            ))}
          </View>
          {LOOSE_UNITS.includes(unit) ? (
            <Text style={{ fontSize: 11, color: theme.textMuted }}>Loose unit — quantity can be decimal (e.g. 0.25 {unit}).</Text>
          ) : null}
          <Divider />
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('common.category')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="—" selected={!categoryId} onPress={() => setCategoryId(null)} />
            {categories.map((c) => (
              <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
            ))}
          </View>
          {/* Without this, a fresh install shows an empty picker and no way out
              of it. The screen re-reads categories on focus, so a new one is
              here by the time the shopkeeper comes back. */}
          <Button
            compact
            variant="ghost"
            title={t('categories.title')}
            icon="pricetags-outline"
            onPress={() => router.push('/categories')}
          />
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('products.trackStock')}</Text>
            <Pressable
              onPress={() => setTrackStock((v) => !v)}
              style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: trackStock ? theme.success : theme.borderStrong, justifyContent: 'center', paddingHorizontal: 3, alignItems: trackStock ? 'flex-end' : 'flex-start' }}
            >
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' }} />
            </Pressable>
          </Row>
          {trackStock ? (
            <Row gap={10}>
              <Field label={t('products.stockField')} value={stock} onChangeText={setStock} keyboardType="decimal-pad" style={{ flex: 1 }} />
              <Field label={t('products.lowStockField')} value={lowStock} onChangeText={setLowStock} keyboardType="decimal-pad" style={{ flex: 1 }} />
            </Row>
          ) : null}
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('products.vat')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {VAT_RATES.map((rate) => (
              <Chip key={rate} label={rate === 0 ? t('products.noVat') : `${formatRate(rate)}%`} selected={vatRate === rate} onPress={() => setVatRate(rate)} />
            ))}
          </View>
          {vatRate > 0 ? (
            <Row gap={8}>
              <Chip label={t('products.vatIncluded')} selected={vatMode === 'inclusive'} onPress={() => setVatMode('inclusive')} />
              <Chip label={t('products.vatAdded')} selected={vatMode === 'exclusive'} onPress={() => setVatMode('exclusive')} />
            </Row>
          ) : null}
        </Card>

        {!isNew && movements.length > 0 ? (
          <Card style={{ gap: 6 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft, marginBottom: 4 }}>{t('products.stockHistory')}</Text>
            {movements.map((m) => (
              <KeyValue
                key={m.id}
                label={`${m.reason} · ${formatDateTime(m.createdAt)}`}
                value={`${m.deltaMilli > 0 ? '+' : ''}${m.deltaMilli / 1000}`}
                tone={m.deltaMilli > 0 ? 'success' : 'danger'}
              />
            ))}
          </Card>
        ) : null}

        <Field label={t('common.notes')} value={notes} onChangeText={setNotes} multiline numberOfLines={3} style={{ minHeight: 80 }} />
        {error ? <Text style={{ fontSize: 13, color: theme.danger }}>{error}</Text> : null}
      </ScrollView>

      <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.md, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.surface }}>
        <Button title={t('action.save')} onPress={save} loading={busy} disabled={busy} icon="checkmark-circle-outline" />
      </View>
    </Screen>
  );
}
