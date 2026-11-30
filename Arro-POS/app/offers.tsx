/** Offers — discounts that apply automatically or on demand at the till. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { deleteOffer, listOffers, saveOffer } from '../src/db/repositories/backoffice';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Offer, OfferKind } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
const KINDS: OfferKind[] = ['percent', 'amount'];

export default function OffersScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [list, setList] = useState<Offer[]>([]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<OfferKind>('percent');
  const [value, setValue] = useState('');
  const [minSpend, setMinSpend] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listOffers(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !name.trim() || !value) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveOffer(db, {
        businessId: business.id, name: name.trim(), kind,
        // percent is stored in basis points; amount in minor units
        valueBp: kind === 'percent' ? Math.round(parseFloat(value) * 100) : parseMoney(value),
        minSpendMinor: parseMoney(minSpend),
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      });
      setName(''); setValue(''); setMinSpend(''); setEndsAt('');
      await load();
    }, {
      setBusy,
      onError: setErr,
    });
  };

  const describe = (o: Offer) => (o.kind === 'percent'
    ? `${(o.valueBp / 100).toFixed(o.valueBp % 100 === 0 ? 0 : 2)}% ${t('offers.off')}`
    : `${formatMoney(o.valueBp, currency)} ${t('offers.off')}`);

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('offers.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('offers.new')}</Text>
          <Field label={t('offers.name')} value={name} onChangeText={setName} placeholder={t('offers.namePlaceholder')} />
          <Row gap={8}>
            {KINDS.map((k) => (
              <Chip key={k} label={t(`offers.kind.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
            ))}
          </Row>
          <Row gap={8}>
            <View style={{ flex: 1 }}><Field label={kind === 'percent' ? t('offers.percent') : t('offers.amount')} value={value} onChangeText={setValue} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label={t('offers.minSpend')} value={minSpend} onChangeText={setMinSpend} keyboardType="decimal-pad" /></View>
          </Row>
          <Field label={t('offers.endsAt')} value={endsAt} onChangeText={setEndsAt} placeholder="2026-12-31" />
          <Button title={t('offers.save')} onPress={add} loading={busy} disabled={busy || !name.trim() || !value} icon="pricetag-outline" />
        </Card>

        {list.length === 0 ? (
          <EmptyState icon="pricetag-outline" title={t('offers.empty')} body={t('offers.emptyBody')} />
        ) : (
          list.map((o) => (
            <Card key={o.id} style={{ padding: spacing.md, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{o.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {describe(o)}{o.minSpendMinor > 0 ? ` · ${t('offers.from', { v: formatMoney(o.minSpendMinor, currency) })}` : ''}
                  </Text>
                </View>
                <Badge tone={o.active ? 'success' : 'neutral'} label={o.active ? t('staff.active') : t('staff.inactive')} />
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{o.endsAt ? t('offers.until', { d: formatDate(o.endsAt) }) : t('offers.noEnd')}</Text>
                <Text
                  onPress={() => void (async () => {
                    const db = await getDatabase();
                    await deleteOffer(db, o.id);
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
