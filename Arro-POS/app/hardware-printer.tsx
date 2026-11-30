/**
 * Printer setup — the name of the printer you use, and what printing path works.
 *
 * The app prints through Android's own print service. It does not speak ESC/POS
 * over Bluetooth or USB, and this screen says so instead of offering a toggle
 * that would do nothing.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { getSetting, setSetting } from '../src/db/repositories/backoffice';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, Field, IconButton, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

const PRINTER_KEY = 'hardware.printer_name';
const COPIES_KEY = 'hardware.receipt_copies';

export default function HardwarePrinterScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [name, setName] = useState('');
  const [copies, setCopies] = useState('1');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = await getDatabase();
    setName((await getSetting(db, PRINTER_KEY)) ?? '');
    setCopies((await getSetting(db, COPIES_KEY)) ?? '1');
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    await runAction(async () => {
      const db = await getDatabase();
      await setSetting(db, PRINTER_KEY, name.trim());
      await setSetting(db, COPIES_KEY, String(Math.min(5, Math.max(1, Number(copies) || 1))));
      setSaved(true);
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('hardwarePrinter.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('hardwarePrinter.intro')}</Text>

        <Card style={{ gap: 10 }}>
          <Field label={t('hardwarePrinter.name')} value={name} onChangeText={setName} placeholder={t('hardwarePrinter.namePlaceholder')} />
          <Field label={t('hardwarePrinter.copies')} value={copies} onChangeText={setCopies} keyboardType="number-pad" placeholder="1" />
          <Button title={t('action.save')} onPress={() => void save()} loading={busy} disabled={busy} />
          {saved ? <Badge tone="success" label={t('hardwarePrinter.saved')} /> : null}
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('hardwarePrinter.howTitle')}</Text>
          <Text style={{ fontSize: 12, lineHeight: 18, color: theme.textMuted }}>{t('hardwarePrinter.how')}</Text>
        </Card>

        <Card style={{ gap: 8 }}>
          <Badge tone="warning" label={t('hardwarePrinter.notTitle')} />
          <Text style={{ fontSize: 12, lineHeight: 18, color: theme.textMuted }}>{t('hardwarePrinter.not')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
