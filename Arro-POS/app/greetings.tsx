/**
 * Greetings — the line at the top of the home screen.
 *
 * A small thing, but a shop that opens with "Good morning, Nimal" instead of a
 * bare screen feels like a shop. The custom line applies to everyone and can be
 * switched off; the time-of-day greeting stays underneath it either way.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { getSetting, setSetting } from '../src/db/repositories/backoffice';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

const GREETING_KEY = 'home.custom_greeting';
const ON_KEY = 'home.custom_greeting_on';

export default function GreetingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [text, setText] = useState('');
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = await getDatabase();
    setText((await getSetting(db, GREETING_KEY)) ?? '');
    setOn((await getSetting(db, ON_KEY)) === '1');
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    await runAction(async () => {
      const db = await getDatabase();
      await setSetting(db, GREETING_KEY, text.trim());
      await setSetting(db, ON_KEY, on ? '1' : '0');
      setSaved(true);
    }, { setBusy, onError: setErr });
  };

  const hour = new Date().getHours();
  const fallback = hour < 12 ? t('home.greetingMorning') : hour < 17 ? t('home.greetingAfternoon') : t('home.greetingEvening');

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('greetings.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('greetings.intro')}</Text>

        <Card style={{ gap: 10 }}>
          <Field label={t('greetings.text')} value={text} onChangeText={setText} placeholder={t('greetings.placeholder')} />
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 13, color: theme.text, flex: 1 }}>{t('greetings.useIt')}</Text>
            <Switch value={on} onValueChange={setOn} trackColor={{ true: theme.primary }} />
          </Row>
          <Button title={t('action.save')} onPress={() => void save()} loading={busy} disabled={busy} />
          {saved ? <Badge tone="success" label={t('hardwarePrinter.saved')} /> : null}
        </Card>

        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('greetings.preview')}</Text>
          <Text style={{ fontSize: 18, fontWeight: '900', color: theme.text }}>
            {on && text.trim() ? text.trim() : fallback}
          </Text>
          <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('greetings.previewBody')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
