/** Stocktake — count what is really on the shelf and post the differences. */

import { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  getStocktakeItems, listStocktakes, openStocktake, postStocktake, recordCount,
} from '../src/db/repositories/stock';
import { parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, EmptyState, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { radius, spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Stocktake, StocktakeItem } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
export default function StocktakeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [list, setList] = useState<Stocktake[]>([]);
  const [active, setActive] = useState<Stocktake | null>(null);
  const [items, setItems] = useState<StocktakeItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    const all = await listStocktakes(db, business.id);
    setList(all);
    const open = all.find((s) => s.status !== 'posted') ?? null;
    setActive(open);
    setItems(open ? await getStocktakeItems(db, open.id) : []);
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const start = async () => {
    if (!business) return;
    setBusy(true);
    try {
      const db = await getDatabase();
      const st = await openStocktake(db, business.id);
      setActive(st);
      setItems(await getStocktakeItems(db, st.id));
      await load();
    } finally {
      setBusy(false);
    }
  };

  const count = async (item: StocktakeItem, value: string) => {
    if (!active) return;
    const db = await getDatabase();
    const milli = Math.round(parseMoney(value) * 1000);
    await recordCount(db, item.id, milli);
    setItems((prev) => prev.map((i) => (i.id === item.id
      ? { ...i, countedMilli: milli, varianceMilli: milli - i.expectedMilli }
      : i)));
  };

  const post = () => {
    if (!active) return;
    const changed = items.filter((i) => i.countedMilli !== null && i.varianceMilli !== 0).length;
    Alert.alert(
      t('stocktake.postTitle'),
      t('stocktake.postBody', { n: changed }),
      [
        { text: t('action.cancel'), style: 'cancel' },
        {
          text: t('stocktake.post'),
          onPress: () => void runAction(async () => {
            const db = await getDatabase();
            await postStocktake(db, active.id, 'Owner');
            setActive(null);
            setItems([]);
            await load();
          }, { setBusy, onError: setErr }),
        },
      ],
    );
  };

  const counted = items.filter((i) => i.countedMilli !== null).length;

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('stocktake.title')}</Text>
        {!active ? <IconButton icon="add" tone="primary" onPress={start} /> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + 110 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        {active ? (
          <>
            <Card style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text }}>{active.number}</Text>
                <Badge tone="warning" label={t('stocktake.inProgress')} />
              </Row>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('stocktake.progress', { done: counted, total: items.length })}</Text>
            </Card>

            {items.map((it) => {
              const diff = it.countedMilli === null ? 0 : it.varianceMilli;
              return (
                <Card key={it.id} style={{ gap: 8 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }}>{it.name}</Text>
                    {it.countedMilli !== null ? (
                      <Badge tone={diff === 0 ? 'success' : diff > 0 ? 'info' : 'danger'} label={`${diff > 0 ? '+' : ''}${(diff / 1000).toFixed(2)}`} />
                    ) : null}
                  </Row>
                  <Row gap={10} style={{ alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, color: theme.textMuted, flex: 1 }}>
                      {t('stocktake.expected')}: {(it.expectedMilli / 1000).toFixed(2)}
                    </Text>
                    <TextInput
                      defaultValue={it.countedMilli === null ? '' : String(it.countedMilli / 1000)}
                      onEndEditing={(e) => void count(it, e.nativeEvent.text)}
                      keyboardType="decimal-pad"
                      placeholder={t('stocktake.counted')}
                      placeholderTextColor={theme.textMuted}
                      style={{ minWidth: 90, textAlign: 'right', borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, paddingVertical: 6, paddingHorizontal: 10, color: theme.text, backgroundColor: theme.surfaceAlt }}
                    />
                  </Row>
                </Card>
              );
            })}
          </>
        ) : (
          <EmptyState icon="clipboard-outline" title={t('stocktake.empty')} body={t('stocktake.emptyBody')} />
        )}

        {list.filter((s) => s.status === 'posted').length > 0 ? (
          <>
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, marginTop: 8 }}>{t('stocktake.history').toUpperCase()}</Text>
            {list.filter((s) => s.status === 'posted').map((s) => (
              <Card key={s.id} style={{ padding: spacing.md }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{s.number}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{s.countedAt ? formatDate(s.countedAt) : ''}</Text>
                </Row>
              </Card>
            ))}
          </>
        ) : null}
      </ScrollView>

      {active ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.surface }}>
          <Button title={t('stocktake.post')} icon="checkmark-done-outline" onPress={post} loading={busy} disabled={busy || counted === 0} />
        </View>
      ) : null}
    </Screen>
  );
}
