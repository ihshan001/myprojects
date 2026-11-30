/** Notes — the shop's own reminders, pinned first. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../src/db';
import { deleteNote, listNotes, saveNote } from '../src/db/repositories/backoffice';
import { useAppStore } from '../src/state/useAppStore';
import { Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { radius, spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Note } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
export default function NotesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [list, setList] = useState<Note[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listNotes(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !title.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveNote(db, { businessId: business.id, title: title.trim(), body: body.trim() || undefined });
      setTitle(''); setBody('');
      await load();
    }, {
      setBusy,
      onError: setErr,
    });
  };

  const pin = async (n: Note) => {
    const db = await getDatabase();
    await saveNote(db, { id: n.id, businessId: n.businessId, title: n.title, body: n.body ?? undefined, pinned: !n.pinned });
    await load();
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('notes.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Field label={t('notes.newTitle')} value={title} onChangeText={setTitle} placeholder={t('notes.titlePlaceholder')} />
          <TextInput
            value={body}
            onChangeText={setBody}
            multiline
            placeholder={t('notes.bodyPlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={{ minHeight: 70, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 10, color: theme.text, backgroundColor: theme.surfaceAlt }}
          />
          <Button title={t('notes.save')} onPress={add} loading={busy} disabled={busy || !title.trim()} icon="create-outline" />
        </Card>

        {list.length === 0 ? (
          <EmptyState icon="create-outline" title={t('notes.empty')} body={t('notes.emptyBody')} />
        ) : (
          list.map((n) => (
            <Card key={n.id} style={{ padding: spacing.md, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, flex: 1 }}>{n.title}</Text>
                <Ionicons
                  name={n.pinned ? 'bookmark' : 'bookmark-outline'}
                  size={16}
                  color={n.pinned ? theme.primary : theme.textMuted}
                  onPress={() => void pin(n)}
                />
              </Row>
              {n.body ? <Text style={{ fontSize: 12, color: theme.textSoft, lineHeight: 17 }}>{n.body}</Text> : null}
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{formatDate(n.updatedAt)}</Text>
                <Text
                  onPress={() => void (async () => {
                    const db = await getDatabase();
                    await deleteNote(db, n.id);
                    await load();
                  })()}
                  style={{ fontSize: 12, fontWeight: '700', color: theme.danger }}
                >
                  {t('action.delete')}
                </Text>
              </Row>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
