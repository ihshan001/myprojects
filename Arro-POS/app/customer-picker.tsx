/** Quick customer picker used from the bill and payment screens. */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { listCustomers, saveCustomer } from '../src/db/repositories';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, EmptyState, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { radius, spacing, useTheme } from '../src/theme';
import type { Customer } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
export default function CustomerPicker() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const setCustomer = useAppStore((s) => s.setCustomer);
  const currency = business?.currency ?? 'LKR';
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setCustomers(await listCustomers(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => c.name.toLowerCase().includes(q) || (c.phone ?? '').includes(q));
  }, [customers, query]);

  const choose = (c: Customer) => {
    setCustomer(c.id, c.name);
    router.back();
  };

  const createQuick = async () => {
    if (!business || !query.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      const created = await saveCustomer(db, { businessId: business.id, name: query.trim() });
      choose(created);
    }, { onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="close" onPress={() => router.back()} />
        <Text style={{ fontSize: 19, fontWeight: '900', color: theme.text, flex: 1 }}>{t('billing.addCustomer')}</Text>
        <IconButton icon="person-add-outline" tone="primary" onPress={() => router.push('/customer/new')} />
      </View>
      <View style={{ paddingHorizontal: spacing.lg }}><ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} /></View>
      <View style={{ padding: spacing.lg, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, paddingHorizontal: 12, backgroundColor: theme.surface }}>
          <Ionicons name="search" size={18} color={theme.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('customers.searchPlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={{ flex: 1, fontSize: 15, color: theme.text, paddingVertical: 10 }}
            autoFocus
          />
        </View>
        <Row gap={8}>
          <Button compact title={t('common.walkIn')} variant="secondary" onPress={() => { setCustomer(null, null); router.back(); }} style={{ flex: 1 }} />
          {query.trim() && filtered.length === 0 ? (
            <Button compact title={`${t('action.create')} · ${query.trim()}`} onPress={createQuick} style={{ flex: 1.6 }} />
          ) : null}
        </Row>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, gap: 8 }}>
        {filtered.length === 0 && !query.trim() ? <EmptyState icon="people-outline" title={t('customers.empty')} /> : null}
        {filtered.map((c) => (
          <Card key={c.id} style={{ padding: spacing.md }} onPress={() => choose(c)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>{c.name}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{c.phone ?? '—'}</Text>
              </View>
              {c.balanceMinor > 0 ? (
                <Badge tone="warning" label={formatMoney(c.balanceMinor, currency)} />
              ) : (
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              )}
            </Row>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
