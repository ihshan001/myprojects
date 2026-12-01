/**
 * Import products — paste rows or pick a CSV. Nothing is written until the user
 * reviews the preview, so a bad paste can never half-import a catalogue.
 */

import { useMemo, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { getDatabase } from '../src/db';
import { listCategories, saveCategory, saveProduct } from '../src/db/repositories';
import { parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

interface ParsedRow {
  name: string;
  priceMinor: number;
  stockMilli: number;
  barcode?: string;
  valid: boolean;
  error?: string;
}

function parseCsv(text: string): ParsedRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const rows: ParsedRow[] = [];
  for (const line of lines) {
    const cells = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cells.length < 2) continue;
    if (/^(name|product|item)$/i.test(cells[0])) continue; // header
    const [name, price, stock, barcode] = cells;
    const priceMinor = parseMoney(price);
    const stockMilli = Math.max(0, Math.round(Number((stock ?? '0').replace(/[^\d.-]/g, '')) * 1000) || 0);
    const valid = name.length > 0 && priceMinor >= 0;
    rows.push({ name, priceMinor, stockMilli, barcode: barcode || undefined, valid, error: valid ? undefined : 'Missing name or price' });
  }
  return rows;
}

export default function ImportScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const reloadCatalog = useAppStore((s) => s.reloadCatalog);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(() => parseCsv(text), [text]);
  const valid = rows.filter((r) => r.valid);
  const invalid = rows.filter((r) => !r.valid);

  const chooseFile = async () => {
    const picked = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'text/plain'], copyToCacheDirectory: true });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    const content = Platform.OS === 'web'
      ? await (await fetch(asset.uri)).text()
      : await new FileSystem.File(asset.uri).text();
    setText(content);
  };

  const commit = async () => {
    if (!business || valid.length === 0) return;
    setBusy(true);
    setError(null);
    const db = await getDatabase();
    const cats = await listCategories(db, business.id);
    let generalId = cats.find((c) => c.name.toLowerCase() === 'imported')?.id;
    if (!generalId) {
      const created = await saveCategory(db, { businessId: business.id, name: 'Imported', sortOrder: 99 });
      generalId = created.id;
    }
    try {
      // One transaction around the whole batch: the screen promises an
      // all-or-nothing import, so a failure on row 50 must not leave 49 rows
      // behind. saveProduct()'s own transaction joins this one.
      await db.transaction(async (tx) => {
        for (const row of valid) {
          await saveProduct(tx, {
            businessId: business.id,
            name: row.name,
            categoryId: generalId,
            priceMinor: row.priceMinor,
            costMinor: 0,
            stockMilli: row.stockMilli,
            lowStockMilli: 5_000,
            barcode: row.barcode ?? null,
            vatRateBp: business.defaultVatRateBp,
            vatMode: business.vatMode,
            trackStock: row.stockMilli > 0,
          });
        }
      });
      await reloadCatalog();
      setDone(t('import.done', { n: valid.length }));
      setText('');
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('import.title')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 10 }}>
          <Field
            label={t('import.paste')}
            hint={t('import.pasteHint')}
            value={text}
            onChangeText={setText}
            multiline
            numberOfLines={8}
            style={{ minHeight: 160 }}
            autoCapitalize="none"
          />
          <Button compact title={t('import.chooseFile')} variant="secondary" icon="document-outline" onPress={chooseFile} />
        </Card>

        {rows.length > 0 ? (
          <Card style={{ gap: 8 }}>
            <Row gap={8}>
              <Badge tone="success" label={t('import.ready', { n: valid.length })} />
              {invalid.length ? <Badge tone="danger" label={t('import.errors', { n: invalid.length })} /> : null}
            </Row>
            {valid.slice(0, 8).map((r, i) => (
              <Row key={`${r.name}-${i}`} style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: theme.text, flex: 1 }} numberOfLines={1}>{r.name}</Text>
                <Text style={{ fontSize: 12, color: theme.textMuted }}>{(r.priceMinor / 100).toFixed(2)} · {r.stockMilli / 1000}</Text>
              </Row>
            ))}
            {valid.length > 8 ? <Text style={{ fontSize: 11, color: theme.textMuted }}>+{valid.length - 8} more…</Text> : null}
            <Button title={t('import.commit', { n: valid.length })} onPress={commit} loading={busy} disabled={busy || valid.length === 0} icon="cloud-upload-outline" />
          </Card>
        ) : null}

        {done ? <Badge tone="success" label={done} /> : null}
        {error ? <Text style={{ fontSize: 13, color: theme.danger }}>{error}</Text> : null}
      </ScrollView>
    </Screen>
  );
}
