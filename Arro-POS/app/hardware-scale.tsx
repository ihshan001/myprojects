/**
 * Weighing scale — where the app stands, stated plainly.
 *
 * A serial or Bluetooth scale needs a native module, and none is bundled. The
 * screen does the one thing it honestly can: record the tare weight and
 * per-kilo rounding used when entering weights by hand, so manual entry is at
 * least consistent between staff.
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

const TARE_KEY = 'hardware.scale_tare_g';
const ROUND_KEY = 'hardware.scale_round_g';

export default function HardwareScaleScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [tare, setTare] = useState('0');
  const [round, setRound] = useState('1');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = await getDatabase();
    setTare((await getSetting(db, TARE_KEY)) ?? '0');
    setRound((await getSetting(db, ROUND_KEY)) ?? '1');
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    await runAction(async () => {
      const db = await getDatabase();
      await setSetting(db, TARE_KEY, String(Math.max(0, Number(tare) || 0)));
      await setSetting(db, ROUND_KEY, String(Math.max(1, Number(round) || 1)));
      setSaved(true);
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('hardwareScale.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Card style={{ gap: 8 }}>
          <Badge tone="warning" label={t('hardwareScale.notConnected')} />
          <Text style={{ fontSize: 12, lineHeight: 18, color: theme.textMuted }}>{t('hardwareScale.why')}</Text>
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('hardwareScale.manual')}</Text>
          <Field label={t('hardwareScale.tare')} value={tare} onChangeText={setTare} keyboardType="number-pad" placeholder="0" />
          <Field label={t('hardwareScale.round')} value={round} onChangeText={setRound} keyboardType="number-pad" placeholder="1" />
          <Button title={t('action.save')} onPress={() => void save()} loading={busy} disabled={busy} />
          {saved ? <Badge tone="success" label={t('hardwarePrinter.saved')} /> : null}
        </Card>
      </ScrollView>
    </Screen>
  );
}
