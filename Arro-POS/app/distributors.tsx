/**
 * Distributors — wholesale buyers with a credit ceiling.
 *
 * The ceiling is enforced, not decorative: an order that would push a
 * distributor past it is refused here rather than discovered at month end.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { distributorHeadroom, listDistributors, saveDistributor } from '../src/db/repositories/operations';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Distributor } from '../src/core/types';

export default function DistributorsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [list, setList] = useState<Distributor[]>([]);
  const [headroom, setHeadroom] = useState<Record<string, number>>({});
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [limit, setLimit] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    const rows = await listDistributors(db, business.id);
    setList(rows);
    const h: Record<string, number> = {};
    for (const d of rows) h[d.id] = await distributorHeadroom(db, d.id);
    setHeadroom(h);
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !name.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveDistributor(db, {
        businessId: business.id,
        name: name.trim(),
        phone: phone.trim() || null,
        creditLimitMinor: parseMoney(limit),
      });
      setName(''); setPhone(''); setLimit('');
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('distributors.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('distributors.intro')}</Text>

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('distributors.add')}</Text>
          <Field label={t('distributors.name')} value={name} onChangeText={setName} />
          <Field label={t('distributors.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <Field label={t('distributors.creditLimit')} value={limit} onChangeText={setLimit} keyboardType="decimal-pad" hint={t('distributors.creditLimitHint')} />
          <Button title={t('distributors.create')} onPress={() => void add()} disabled={busy || !name.trim()} />
        </Card>

        {list.length === 0 ? (
          <EmptyState icon="storefront-outline" title={t('distributors.none')} body={t('distributors.noneBody')} />
        ) : list.map((d) => {
          const left = headroom[d.id] ?? 0;
          const maxed = d.creditLimitMinor > 0 && left <= 0;
          return (
            <Card key={d.id} style={{ gap: 8 }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{d.name}</Text>
                  {d.phone ? <Text style={{ fontSize: 11, color: theme.textMuted }}>{d.phone}</Text> : null}
                </View>
                {d.creditLimitMinor > 0 ? (
                  <Badge tone={maxed ? 'danger' : 'success'} label={formatMoney(left, currency)} />
                ) : (
                  <Badge tone="neutral" label={t('distributors.noLimit')} />
                )}
              </Row>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>
                {t('distributors.headroom', { limit: formatMoney(d.creditLimitMinor, currency) })}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  compact variant="secondary" title={t('distributors.newOrder')}
                  onPress={() => router.push(`/distributor-order?distributorId=${d.id}`)}
                  disabled={busy || maxed}
                />
              </View>
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
