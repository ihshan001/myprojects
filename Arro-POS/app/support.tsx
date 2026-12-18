/**
 * Support — how to reach a human, and what to include so it is fixable first time.
 *
 * The contact details are entered by the shop, not baked in: this build has no
 * support desk behind it, and inventing a phone number would send people to a
 * line that does not exist. What it does is collect the facts a developer needs
 * (version, device, database size) so the first message is useful.
 */

import { useCallback, useState } from 'react';
import { Linking, Platform, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { getDatabase } from '../src/db';
import { getSetting, setSetting } from '../src/db/repositories/backoffice';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, Field, IconButton, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function SupportScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [facts, setFacts] = useState({ version: '', device: '', tables: 0, rows: 0 });

  const load = useCallback(async () => {
    const db = await getDatabase();
    setPhone((await getSetting(db, 'support.phone')) ?? '');
    // A short, non-identifying summary. No customer names, no amounts.
    const tables = await db.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`,
    );
    const sales = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM sale');
    setFacts({
      version: Constants.expoConfig?.version ?? '1.0.0',
      device: `${Platform.OS} ${String(Platform.Version)}`,
      tables: tables?.n ?? 0,
      rows: sales?.n ?? 0,
    });
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    await runAction(async () => {
      const db = await getDatabase();
      await setSetting(db, 'support.phone', phone.trim());
    }, { setBusy, onError: setErr });
  };

  const call = () => {
    if (!phone.trim()) return;
    const digits = phone.replace(/[^\d+]/g, '');
    void Linking.openURL(`tel:${digits}`);
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('support.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Card style={{ gap: 8 }}>
          <Badge tone="warning" label={t('support.noDesk')} />
          <Text style={{ fontSize: 12, lineHeight: 18, color: theme.textMuted }}>{t('support.noDeskBody')}</Text>
        </Card>

        <Card style={{ gap: 10 }}>
          <Field label={t('support.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder={t('support.phonePlaceholder')} />
          <Button title={t('action.save')} onPress={() => void save()} loading={busy} disabled={busy} />
          {phone.trim() ? <Button variant="ghost" title={t('support.call')} onPress={call} /> : null}
        </Card>

        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('support.include')}</Text>
          <Text style={{ fontSize: 12, lineHeight: 19, color: theme.text, fontFamily: 'monospace' }}>
            {`${t('support.version')}: ${facts.version}\n${t('support.device')}: ${facts.device}\n${t('support.tables')}: ${facts.tables}\n${t('support.sales')}: ${facts.rows}`}
          </Text>
          <Text style={{ fontSize: 11, lineHeight: 17, color: theme.textMuted }}>{t('support.includeBody')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
