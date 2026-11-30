/**
 * Places — where stock can live: the shop, a van, a storeroom.
 *
 * Transfers accept a free-text place today. Registering them makes the list
 * consistent, so "Van 1" and "van1" stop being two different destinations.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listPlaces, savePlace, type Place } from '../src/db/repositories/operations';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

const KINDS = ['shop', 'store', 'van', 'shelf'] as const;

export default function SettingsPlacesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [places, setPlaces] = useState<Place[]>([]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<string>('shop');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setPlaces(await listPlaces(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !name.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await savePlace(db, { businessId: business.id, name: name.trim(), kind });
      setName('');
      await load();
    }, { setBusy, onError: setErr });
  };

  // Editing state for the place being renamed.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const startRename = (p: Place) => { setEditingId(p.id); setEditName(p.name); };

  const saveRename = async (p: Place) => {
    if (!editName.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await savePlace(db, { id: p.id, businessId: business!.id, name: editName.trim(), kind: p.kind });
      setEditingId(null);
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('settingsPlaces.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('settingsPlaces.intro')}</Text>

        <Card style={{ gap: 10 }}>
          <Field label={t('settingsPlaces.name')} value={name} onChangeText={setName} placeholder={t('settingsPlaces.placeholder')} />
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {KINDS.map((k) => (
              <Button key={k} compact title={t(`settingsPlaces.kind.${k}`)} variant={kind === k ? 'primary' : 'ghost'} onPress={() => setKind(k)} />
            ))}
          </Row>
          <Button title={t('settingsPlaces.add')} onPress={() => void add()} disabled={busy || !name.trim()} />
        </Card>

        {places.length === 0 ? (
          <EmptyState icon="location-outline" title={t('settingsPlaces.none')} body={t('settingsPlaces.noneBody')} />
        ) : places.map((p) => (
          <Card key={p.id} style={{ gap: 8 }}>
            {editingId === p.id ? (
              <>
                <Field label={t('settingsPlaces.name')} value={editName} onChangeText={setEditName} />
                <Row gap={8}>
                  <View style={{ flex: 1 }}><Button compact title={t('action.save')} onPress={() => void saveRename(p)} disabled={busy} /></View>
                  <View style={{ flex: 1 }}><Button compact variant="ghost" title={t('action.cancel')} onPress={() => setEditingId(null)} disabled={busy} /></View>
                </Row>
              </>
            ) : (
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{p.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{t(`settingsPlaces.kind.${p.kind}`, p.kind)}</Text>
                </View>
                <Button compact variant="ghost" title={t('settingsPlaces.rename')} onPress={() => startRename(p)} disabled={busy} />
              </Row>
            )}
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
