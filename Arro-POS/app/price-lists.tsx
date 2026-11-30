/** Price lists — retail / wholesale markups applied to product prices. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { deletePriceList, listPriceLists, savePriceList } from '../src/db/repositories/backoffice';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { PriceList } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
export default function PriceListsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [list, setList] = useState<PriceList[]>([]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<PriceList['kind']>('retail');
  const [markup, setMarkup] = useState('0');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listPriceLists(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !name.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await savePriceList(db, {
        businessId: business.id, name: name.trim(), kind,
        markupBp: Math.round(parseFloat(markup || '0') * 100),
      });
      setName(''); setMarkup('0');
      await load();
    }, {
      setBusy,
      onError: setErr,
    });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('priceLists.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('priceLists.new')}</Text>
          <Field label={t('priceLists.name')} value={name} onChangeText={setName} placeholder="Wholesale" />
          <Row gap={8}>
            {(['retail', 'wholesale', 'custom'] as PriceList['kind'][]).map((k) => (
              <Chip key={k} label={t(`priceLists.kind.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
            ))}
          </Row>
          <Field label={t('priceLists.markup')} value={markup} onChangeText={setMarkup} keyboardType="decimal-pad" hint={t('priceLists.markupHint')} />
          <Button title={t('priceLists.save')} onPress={add} loading={busy} disabled={busy || !name.trim()} icon="list-outline" />
        </Card>

        {list.length === 0 ? (
          <EmptyState icon="list-outline" title={t('priceLists.empty')} body={t('priceLists.emptyBody')} />
        ) : (
          list.map((p) => (
            <Card key={p.id} style={{ padding: spacing.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{p.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {t(`priceLists.kind.${p.kind}`)} · {p.markupBp >= 0 ? '+' : ''}{(p.markupBp / 100).toFixed(2)}%
                  </Text>
                </View>
                <Badge tone={p.active ? 'success' : 'neutral'} label={p.active ? t('staff.active') : t('staff.inactive')} />
              </Row>
              <Text
                onPress={() => void (async () => {
                  const db = await getDatabase();
                  await deletePriceList(db, p.id);
                  await load();
                })()}
                style={{ fontSize: 12, fontWeight: '700', color: theme.danger, marginTop: 6 }}
              >
                {t('action.delete')}
              </Text>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
