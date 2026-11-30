/**
 * Payment & approval settings — the discount threshold that triggers an owner
 * sign-off, and the payment methods the counter offers.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { readDiscountThreshold, writeDiscountThreshold } from '../src/db/repositories/operations';
import { getSetting, setSetting } from '../src/db/repositories/backoffice';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Button, Card, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

const METHODS = ['cash', 'card', 'bank', 'credit', 'wallet'] as const;

export default function PaymentSettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [threshold, setThreshold] = useState('');
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    const db = await getDatabase();
    const minor = await readDiscountThreshold(db);
    setThreshold(minor ? String(minor / 100) : '');
    const raw = await getSetting(db, 'payment_methods');
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    const on: Record<string, boolean> = {};
    for (const m of METHODS) on[m] = Array.isArray(parsed) ? parsed.includes(m) : true;
    setEnabled(on);
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    await runAction(async () => {
      const db = await getDatabase();
      await writeDiscountThreshold(db, parseMoney(threshold));
      await setSetting(db, 'payment_methods', JSON.stringify(METHODS.filter((m) => enabled[m])));
      setSaved(true);
    }, { setBusy, onError: setErr });
  };

  const thresholdMinor = parseMoney(threshold);

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('settingsPayments.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('settingsPayments.approval')}</Text>
          <Field
            label={t('settingsPayments.threshold')}
            value={threshold}
            onChangeText={setThreshold}
            keyboardType="decimal-pad"
            hint={t('settingsPayments.thresholdHint')}
          />
          <Text style={{ fontSize: 12, color: theme.textMuted }}>
            {thresholdMinor > 0
              ? t('settingsPayments.thresholdNow', { amount: formatMoney(thresholdMinor, currency) })
              : t('settingsPayments.thresholdZero')}
          </Text>
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('settingsPayments.methods')}</Text>
          {METHODS.map((m) => (
            <Row key={m} style={{ justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 14, color: theme.text }}>{t(`payment.${m}`)}</Text>
              <Switch value={enabled[m] ?? true} onValueChange={(v) => setEnabled((e) => ({ ...e, [m]: v }))} />
            </Row>
          ))}
        </Card>

        <Button title={t('action.save')} onPress={() => void save()} disabled={busy} loading={busy} />
        {saved ? <Text style={{ fontSize: 12, color: theme.success }}>{t('settingsPayments.saved')}</Text> : null}
      </ScrollView>
    </Screen>
  );
}
