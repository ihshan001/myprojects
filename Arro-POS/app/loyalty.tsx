/** Loyalty — how many points a customer earns per hundred rupees spent. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listLoyaltyRules, saveLoyaltyRule } from '../src/db/repositories/backoffice';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { LoyaltyRule } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
export default function LoyaltyScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [rules, setRules] = useState<LoyaltyRule[]>([]);
  const [name, setName] = useState('Standard');
  const [earn, setEarn] = useState('1');
  const [redeem, setRedeem] = useState('1');
  const [minSpend, setMinSpend] = useState('0');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setRules(await listLoyaltyRules(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !name.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveLoyaltyRule(db, {
        businessId: business.id, name: name.trim(),
        earnPer100: Number(earn) || 1,
        redeemValueMinor: parseMoney(redeem),
        minSpendMinor: parseMoney(minSpend),
      });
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
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('loyalty.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('loyalty.new')}</Text>
          <Field label={t('loyalty.ruleName')} value={name} onChangeText={setName} />
          <Row gap={8}>
            <View style={{ flex: 1 }}><Field label={t('loyalty.earn')} value={earn} onChangeText={setEarn} keyboardType="number-pad" hint={t('loyalty.earnHint')} /></View>
            <View style={{ flex: 1 }}><Field label={t('loyalty.redeem')} value={redeem} onChangeText={setRedeem} keyboardType="decimal-pad" hint={t('loyalty.redeemHint', { currency })} /></View>
          </Row>
          <Field label={t('loyalty.minSpend')} value={minSpend} onChangeText={setMinSpend} keyboardType="decimal-pad" hint={t('loyalty.minSpendHint')} />
          <Button title={t('loyalty.save')} onPress={add} loading={busy} disabled={busy} icon="star-outline" />
        </Card>

        {rules.length === 0 ? (
          <EmptyState icon="star-outline" title={t('loyalty.empty')} body={t('loyalty.emptyBody')} />
        ) : (
          rules.map((r) => (
            <Card key={r.id} style={{ padding: spacing.md, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{r.name}</Text>
                <Badge tone={r.active ? 'success' : 'neutral'} label={r.active ? t('staff.active') : t('staff.inactive')} />
              </Row>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>
                {t('loyalty.summary', { n: r.earnPer100, v: formatMoney(r.redeemValueMinor, currency) })}
              </Text>
              {r.minSpendMinor > 0 ? (
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('loyalty.from', { v: formatMoney(r.minSpendMinor, currency) })}</Text>
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
