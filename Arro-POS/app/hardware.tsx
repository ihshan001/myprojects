/**
 * Hardware — what the app can actually drive, and what it cannot.
 *
 * This screen exists mostly to be honest. Receipt printing goes through the
 * Android print service, which works with any printer the phone can see. Direct
 * ESC/POS over Bluetooth or USB is not implemented, and a scale cannot be read
 * because no native module for serial scales is bundled. Saying so here is
 * better than a settings screen whose toggles do nothing.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { getSetting, setSetting } from '../src/db/repositories/backoffice';
import { runAction } from '../src/lib/runAction';
import { Button, Card, ErrorBanner, Field, IconButton, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function HardwareScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [printerName, setPrinterName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    const db = await getDatabase();
    setPrinterName((await getSetting(db, 'printer_label')) ?? '');
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    await runAction(async () => {
      const db = await getDatabase();
      await setSetting(db, 'printer_label', printerName.trim());
      setSaved(true);
    }, { setBusy, onError: setErr });
  };

  const Row2 = ({ ok, title, body }: { ok: boolean; title: string; body: string }) => (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 8 }}>
      <Ionicons
        name={ok ? 'checkmark-circle' : 'close-circle-outline'}
        size={20}
        color={ok ? theme.success : theme.textMuted}
      />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{title}</Text>
        <Text style={{ fontSize: 12, lineHeight: 18, color: theme.textMuted }}>{body}</Text>
      </View>
    </View>
  );

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('hardware.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Card style={{ gap: 4 }}>
          <Row2 ok title={t('hardware.print.okTitle')} body={t('hardware.print.okBody')} />
          <Row2 ok={false} title={t('hardware.print.escposTitle')} body={t('hardware.print.escposBody')} />
        </Card>

        <Card style={{ gap: 4 }}>
          <Row2 ok title={t('hardware.scan.okTitle')} body={t('hardware.scan.okBody')} />
          <Row2 ok={false} title={t('hardware.scale.title')} body={t('hardware.scale.body')} />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('hardware.printerLabel')}</Text>
          <Field
            label={t('hardware.printerName')}
            value={printerName}
            onChangeText={setPrinterName}
            placeholder={t('hardware.printerPlaceholder')}
            hint={t('hardware.printerHint')}
          />
          <Button title={t('action.save')} onPress={() => void save()} disabled={busy} />
          {saved ? <Text style={{ fontSize: 12, color: theme.success }}>{t('hardware.saved')}</Text> : null}
        </Card>

        <Button variant="secondary" title={t('hardware.runDiagnostics')} onPress={() => router.push('/diagnostics')} />
        <Button variant="ghost" title={t('hardware.scannerSettings')} onPress={() => router.push('/scanner-settings')} />
      </ScrollView>
    </Screen>
  );
}
