/**
 * Shops — run more than one business from one install.
 *
 * The open shop is stored as the `active_business_id` setting. Switching reloads
 * the whole store because every catalogue query is scoped to a business id, and
 * the cart is cleared so a bill in progress cannot be saved against the wrong
 * shop.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { createBusiness, deleteBusiness, listBusinesses } from '../src/db/repositories';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Business } from '../src/core/types';

export default function ShopsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const active = useAppStore((s) => s.business);
  const switchBusiness = useAppStore((s) => s.switchBusiness);

  const [shops, setShops] = useState<Business[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = await getDatabase();
    setShops(await listBusinesses(db));
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const open = async (shop: Business) => {
    if (shop.id === active?.id) return;
    await runAction(async () => {
      await switchBusiness(shop.id);
      await load();
    }, { setBusy, onError: setErr });
  };

  const add = async () => {
    if (!name.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      const created = await createBusiness(db, { name: name.trim() });
      setName('');
      await load();
      // A brand-new shop has no catalogue, so opening it straight away is the
      // obvious next step and avoids a second tap.
      await switchBusiness(created.id);
    }, { setBusy, onError: setErr });
  };

  const remove = async (shop: Business) => {
    await runAction(async () => {
      const db = await getDatabase();
      const result = await deleteBusiness(db, shop.id);
      if (!result.ok) {
        setErr(result.reason === 'last' ? t('shops.lastShop') : t('shops.cannotDeleteActive'));
        return;
      }
      await load();
    }, { setBusy, onError: setErr });
  };

  const canRemove = shops.length > 1;

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('shops.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('shops.intro')}</Text>

        {shops.map((shop) => {
          const isActive = shop.id === active?.id;
          return (
            <Card key={shop.id} style={{ gap: 10 }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>{shop.name}</Text>
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>
                    {shop.currency} · VAT {shop.defaultVatRateBp / 100}%
                  </Text>
                </View>
                {isActive ? <Badge label={t('shops.open')} tone="primary" /> : null}
              </Row>

              <Row gap={8}>
                {isActive ? null : (
                  <View style={{ flex: 1 }}>
                    <Button title={t('shops.switch')} onPress={() => void open(shop)} disabled={busy} variant="secondary" />
                  </View>
                )}
                {canRemove && !isActive ? (
                  <View style={{ flex: 1 }}>
                    <Button title={t('shops.remove')} onPress={() => void remove(shop)} disabled={busy} variant="ghost" />
                  </View>
                ) : null}
              </Row>
            </Card>
          );
        })}

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('shops.add')}</Text>
          <Field label={t('shops.name')} value={name} onChangeText={setName} />
          <Button title={t('shops.create')} onPress={() => void add()} disabled={busy || !name.trim()} />
          <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('shops.emptyHint')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
