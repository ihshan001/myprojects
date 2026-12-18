/**
 * Categories — the groups products belong to.
 *
 * Products have had a category field since the first release, and the product
 * form let you pick one, but nothing in the app ever created a category. On a
 * fresh install the picker was always empty and the filter chips never appeared.
 * This is the missing half.
 */

import { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { deleteCategory, listCategories, reorderCategory, saveCategory, type Category } from '../src/db/repositories/operations';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

const COLORS = ['#2563EB', '#16A34A', '#EA580C', '#DB2777', '#7C3AED', '#0891B2', '#CA8A04', '#DC2626'];

export default function CategoriesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [list, setList] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listCategories(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const reset = () => { setEditingId(null); setName(''); setColor(COLORS[0]); };

  const submit = async () => {
    if (!business || !name.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveCategory(db, {
        id: editingId ?? undefined,
        businessId: business.id,
        name,
        color,
        sortOrder: editingId ? list.find((c) => c.id === editingId)?.sortOrder ?? 0 : list.length,
      });
      reset();
      await load();
    }, { setBusy, onError: setErr });
  };

  const startEdit = (c: Category) => {
    setEditingId(c.id);
    setName(c.name);
    setColor(c.color ?? COLORS[0]);
  };

  const confirmDelete = (c: Category) => {
    Alert.alert(
      t('categories.deleteTitle', { name: c.name }),
      c.productCount > 0
        ? t('categories.deleteWithProducts', { count: c.productCount })
        : t('categories.deleteBody'),
      [
        { text: t('action.cancel'), style: 'cancel' },
        {
          text: t('action.delete'),
          style: 'destructive',
          onPress: () => void runAction(async () => {
            const db = await getDatabase();
            await deleteCategory(db, c.id);
            if (editingId === c.id) reset();
            await load();
          }, { setBusy, onError: setErr }),
        },
      ],
    );
  };

  const move = async (c: Category, delta: number) => {
    const i = list.findIndex((x) => x.id === c.id);
    const j = i + delta;
    if (j < 0 || j >= list.length) return;
    await runAction(async () => {
      const db = await getDatabase();
      // Swap positions with the neighbour so ordering is a real reorder, not a
      // guess at what number the neighbour holds.
      await reorderCategory(db, list[i].id, j);
      await reorderCategory(db, list[j].id, i);
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('categories.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Card style={{ gap: 10 }}>
          <Field
            label={editingId ? t('categories.rename') : t('categories.new')}
            value={name}
            onChangeText={setName}
            placeholder={t('categories.placeholder')}
          />
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                accessibilityRole="button"
                accessibilityLabel={t('categories.pickColour')}
                style={{
                  width: 30, height: 30, borderRadius: 15, backgroundColor: c,
                  borderWidth: color === c ? 3 : 0, borderColor: theme.text,
                }}
              />
            ))}
          </Row>
          <Row gap={8}>
            <View style={{ flex: 1 }}>
              <Button title={editingId ? t('action.save') : t('categories.add')} onPress={() => void submit()} loading={busy} disabled={busy || !name.trim()} />
            </View>
            {editingId ? (
              <View style={{ flex: 1 }}>
                <Button variant="ghost" title={t('action.cancel')} onPress={reset} disabled={busy} />
              </View>
            ) : null}
          </Row>
        </Card>

        {list.length === 0 ? (
          <EmptyState icon="pricetags-outline" title={t('categories.none')} body={t('categories.noneBody')} />
        ) : list.map((c, i) => (
          <Card key={c.id} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Row gap={10} style={{ alignItems: 'center', flex: 1 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.color ?? theme.textMuted }} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{c.name}</Text>
              </Row>
              <Badge tone={c.productCount > 0 ? 'info' : 'neutral'} label={t('categories.count', { count: c.productCount })} />
            </Row>
            <Row gap={6}>
              <Button compact variant="ghost" title="↑" onPress={() => void move(c, -1)} disabled={busy || i === 0} />
              <Button compact variant="ghost" title="↓" onPress={() => void move(c, 1)} disabled={busy || i === list.length - 1} />
              <View style={{ flex: 1 }} />
              <Button compact variant="ghost" title={t('action.edit')} onPress={() => startEdit(c)} disabled={busy} />
              <Button compact variant="ghost" title={t('action.delete')} onPress={() => confirmDelete(c)} disabled={busy} />
            </Row>
          </Card>
        ))}

        <Card style={{ gap: 4 }}>
          <Text style={{ fontSize: 11, lineHeight: 17, color: theme.textMuted }}>{t('categories.deleteHonesty')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
