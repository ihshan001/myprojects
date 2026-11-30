/**
 * Recycle bin — restore something deleted by mistake.
 *
 * Deleting a product or customer is a soft delete, so the row survives and can
 * be brought back. Without this screen the soft delete is pointless: the data
 * is still there but nothing can reach it.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { Button, Card, EmptyState, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { runAction } from '../src/lib/runAction';
import { useAppStore } from '../src/state/useAppStore';

interface Deleted {
  id: string;
  table: 'product' | 'customer' | 'supplier';
  name: string;
  deletedAt: string;
}

export default function RecycleBinScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [rows, setRows] = useState<Deleted[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    await runAction(async () => {
      const db = await getDatabase();
      const out: Deleted[] = [];
      for (const table of ['product', 'customer', 'supplier'] as const) {
        const found = await db.all<{ id: string; name: string; deleted_at: string }>(
          `SELECT id, name, deleted_at FROM ${table} WHERE business_id = ? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 50`,
          business.id,
        );
        for (const f of found) out.push({ id: f.id, table, name: f.name, deletedAt: f.deleted_at });
      }
      out.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
      setRows(out);
    }, { onError: setErr });
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const restore = async (row: Deleted) => {
    await runAction(async () => {
      const db = await getDatabase();
      const ts = new Date().toISOString();
      await db.run(`UPDATE ${row.table} SET deleted_at = NULL, updated_at = ? WHERE id = ?`, [ts, row.id]);
      await load();
    }, { setBusy, onError: setErr });
  };

  const label = (table: Deleted['table']) =>
    table === 'product' ? t('recycle.products') : table === 'customer' ? t('recycle.customers') : t('recycle.suppliers');

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('recycle.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('recycle.intro')}</Text>

        {rows.length === 0 ? (
          <EmptyState icon="trash-bin-outline" title={t('recycle.none')} body={t('recycle.noneBody')} />
        ) : rows.map((r) => (
          <Card key={`${r.table}-${r.id}`} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }} numberOfLines={1}>{r.name}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>
                  {label(r.table)} · {r.deletedAt.slice(0, 10)}
                </Text>
              </View>
              <Button compact variant="secondary" title={t('recycle.restore')} onPress={() => void restore(r)} disabled={busy} />
            </Row>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
