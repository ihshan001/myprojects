/** Custom fields — extra labels a shop wants on products or customers. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  deleteCustomField, listCustomFields, saveCustomField,
} from '../src/db/repositories/backoffice';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { CustomField } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
const ENTITIES: CustomField['entity'][] = ['product', 'customer', 'supplier'];
const KINDS: CustomField['kind'][] = ['text', 'number', 'date', 'select'];

export default function CustomFieldsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [list, setList] = useState<CustomField[]>([]);
  const [label, setLabel] = useState('');
  const [entity, setEntity] = useState<CustomField['entity']>('product');
  const [kind, setKind] = useState<CustomField['kind']>('text');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listCustomFields(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !label.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveCustomField(db, {
        businessId: business.id, entity, label: label.trim(), kind,
        sortOrder: list.length,
      });
      setLabel('');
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
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('customFields.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Field label={t('customFields.label')} value={label} onChangeText={setLabel} placeholder={t('customFields.labelPlaceholder')} />
          <Row gap={8}>
            {ENTITIES.map((e) => (
              <Chip key={e} label={t(`customFields.entity.${e}`)} selected={entity === e} onPress={() => setEntity(e)} />
            ))}
          </Row>
          <Row gap={8}>
            {KINDS.map((k) => (
              <Chip key={k} label={t(`customFields.kind.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
            ))}
          </Row>
          <Button title={t('customFields.add')} onPress={add} loading={busy} disabled={busy || !label.trim()} icon="add-circle-outline" />
        </Card>

        {list.length === 0 ? (
          <EmptyState icon="options-outline" title={t('customFields.empty')} body={t('customFields.emptyBody')} />
        ) : (
          list.map((f) => (
            <Card key={f.id} style={{ padding: spacing.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{f.label}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{t(`customFields.entity.${f.entity}`)} · {t(`customFields.kind.${f.kind}`)}</Text>
                </View>
                <Row gap={8}>
                  <Badge tone="neutral" label={String(f.sortOrder + 1)} />
                  <Text
                    onPress={() => void (async () => {
                      const db = await getDatabase();
                      await deleteCustomField(db, f.id);
                      await load();
                    })()}
                    style={{ fontSize: 12, fontWeight: '700', color: theme.danger }}
                  >
                    {t('action.delete')}
                  </Text>
                </Row>
              </Row>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
