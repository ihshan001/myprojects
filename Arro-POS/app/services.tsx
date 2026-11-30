/**
 * Services — things you sell that have no stock: a haircut, a repair, a
 * delivery charge.
 *
 * A service is retired, never deleted, because it appears on past bills and
 * deleting it would leave those bills with a line that reconciles to nothing.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listServices, retireService, saveService } from '../src/db/repositories/operations';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Service } from '../src/core/types';

export default function ServicesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [list, setList] = useState<Service[]>([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listServices(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !name.trim()) return;
    const minor = parseMoney(price);
    if (minor <= 0) { setErr(t('services.priceRequired')); return; }
    await runAction(async () => {
      const db = await getDatabase();
      await saveService(db, { businessId: business.id, name: name.trim(), priceMinor: minor });
      setName(''); setPrice('');
      await load();
    }, { setBusy, onError: setErr });
  };

  const retire = async (s: Service) => {
    await runAction(async () => {
      const db = await getDatabase();
      await retireService(db, s.id);
      await load();
    }, { setBusy, onError: setErr });
  };

  const restore = async (s: Service) => {
    await runAction(async () => {
      const db = await getDatabase();
      await saveService(db, {
        id: s.id, businessId: s.businessId, name: s.name,
        priceMinor: s.priceMinor, vatRateBp: s.vatRateBp, unit: s.unit, notes: s.notes, active: true,
      });
      await load();
    }, { setBusy, onError: setErr });
  };

  const active = list.filter((s) => s.active);
  const retired = list.filter((s) => !s.active);

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('services.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('services.intro')}</Text>

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('services.add')}</Text>
          <Field label={t('services.name')} value={name} onChangeText={setName} placeholder={t('services.namePlaceholder')} />
          <Field label={t('services.price')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
          <Button title={t('services.create')} onPress={() => void add()} disabled={busy || !name.trim()} />
        </Card>

        {active.length === 0 && retired.length === 0 ? (
          <EmptyState icon="construct-outline" title={t('services.none')} body={t('services.noneBody')} />
        ) : null}

        {active.map((s) => (
          <Card key={s.id} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, flex: 1 }}>{s.name}</Text>
              <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{formatMoney(s.priceMinor, currency)}</Text>
            </Row>
            <Button compact variant="ghost" title={t('services.retire')} onPress={() => void retire(s)} disabled={busy} />
          </Card>
        ))}

        {retired.length > 0 ? (
          <>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>{t('services.retired')}</Text>
            {retired.map((s) => (
              <Card key={s.id} style={{ gap: 8, opacity: 0.7 }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, color: theme.textSoft, flex: 1 }}>{s.name}</Text>
                  <Badge tone="neutral" label={t('services.inactive')} />
                </Row>
                <Button compact variant="secondary" title={t('services.restore')} onPress={() => void restore(s)} disabled={busy} />
              </Card>
            ))}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
