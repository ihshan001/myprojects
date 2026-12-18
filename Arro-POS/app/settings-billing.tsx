/**
 * Billing settings — the letters on the front of your invoice numbers.
 *
 * Changing the prefix starts a fresh series; it does not renumber anything
 * already issued. That is stated on the screen, because a shop that changes its
 * prefix midway needs to know the old invoices keep their old numbers.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { getSetting, setSetting } from '../src/db/repositories/backoffice';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, Field, IconButton, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function SettingsBillingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [prefix, setPrefix] = useState('INV');
  const [footer, setFooter] = useState('');
  const [lastNumber, setLastNumber] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    const b = await db.get<{ bill_prefix: string; receipt_footer: string | null }>(
      'SELECT bill_prefix, receipt_footer FROM business WHERE id = ?', business.id,
    );
    setPrefix(b?.bill_prefix ?? 'INV');
    setFooter(b?.receipt_footer ?? (await getSetting(db, 'receipt.footer')) ?? '');
    // Show the highest invoice already issued, so the effect of a change is visible.
    const last = await db.get<{ number: string | null }>(
      `SELECT number FROM document WHERE business_id = ? AND kind = 'invoice'
       ORDER BY CAST(SUBSTR(number, INSTR(number, '-') + 1) AS INTEGER) DESC LIMIT 1`,
      business.id,
    );
    setLastNumber(last?.number ?? null);
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    if (!business) return;
    const clean = prefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!clean) { setErr(t('settingsBilling.badPrefix')); return; }
    await runAction(async () => {
      const db = await getDatabase();
      await db.run(
        'UPDATE business SET bill_prefix = ?, receipt_footer = ?, updated_at = ? WHERE id = ?',
        [clean, footer.trim() || null, new Date().toISOString(), business.id],
      );
      await setSetting(db, 'receipt.footer', footer.trim());
      setPrefix(clean);
      setSaved(true);
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('settingsBilling.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('settingsBilling.intro')}</Text>

        <Card style={{ gap: 10 }}>
          <Field label={t('settingsBilling.prefix')} value={prefix} onChangeText={setPrefix} placeholder="INV" autoCapitalize="characters" />
          <Text style={{ fontSize: 12, color: theme.textMuted }}>
            {t('settingsBilling.example', { prefix: prefix.trim().toUpperCase() || 'INV' })}
          </Text>
          <Field label={t('settingsBilling.footer')} value={footer} onChangeText={setFooter} placeholder={t('settingsBilling.footerPlaceholder')} />
          <Button title={t('action.save')} onPress={() => void save()} loading={busy} disabled={busy} />
          {saved ? <Badge tone="success" label={t('hardwarePrinter.saved')} /> : null}
        </Card>

        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('settingsBilling.lastNumber')}</Text>
          <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text }}>{lastNumber ?? t('settingsBilling.noneYet')}</Text>
          <Text style={{ fontSize: 11, lineHeight: 17, color: theme.textMuted }}>{t('settingsBilling.seriesBody')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
