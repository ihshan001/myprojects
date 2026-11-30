/**
 * Customers & dues — the hero screen. Sorted by what is owed, with one-tap
 * WhatsApp reminders, statements and payment recording.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../../src/db';
import {
  agingBuckets, customerDues, duesSummary, listCustomers, recordCustomerPayment,
} from '../../src/db/repositories';
import { formatMoney, parseMoney } from '../../src/core/money';
import { useAppStore } from '../../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, Field, IconButton, Row, Screen, StatTile, TextButton } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';
import { whatsappNumber } from '../../src/lib/format';
import type { Customer } from '../../src/core/types';

export default function CustomersScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [dues, setDues] = useState({ totalMinor: 0, customerCount: 0 });
  const [aging, setAging] = useState({ current: 0, d1_7: 0, d8_30: 0, d30plus: 0 });
  const [query, setQuery] = useState('');
  const [duesOnly, setDuesOnly] = useState(true);
  const [paying, setPaying] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    const [list, summary, buckets] = await Promise.all([
      listCustomers(db, business.id, query || undefined),
      duesSummary(db, business.id),
      agingBuckets(db, business.id),
    ]);
    setCustomers(list);
    setDues(summary);
    setAging(buckets);
  }, [business, query]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const filtered = useMemo(
    () => (duesOnly ? customers.filter((c) => c.balanceMinor > 0) : customers),
    [customers, duesOnly],
  );

  const sendReminder = async (customer: Customer) => {
    const message = t('customers.reminderMessage', {
      name: customer.name,
      amount: formatMoney(customer.balanceMinor, currency, { hideSymbol: true }),
      shop: business?.name ?? 'Arro POS',
    });
    const number = whatsappNumber(customer.phone);
    const url = number
      ? `https://wa.me/${number}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
    try {
      await Linking.openURL(url);
    } catch {
      // Phone-less customers can still copy the message.
    }
  };

  const savePayment = async () => {
    if (!business || !paying) return;
    const amount = parseMoney(payAmount);
    if (amount <= 0) return;
    setBusy(true);
    const db = await getDatabase();
    await recordCustomerPayment(db, {
      businessId: business.id,
      customerId: paying.id,
      amountMinor: amount,
      method: 'cash',
      note: 'Dues settlement',
    });
    setBusy(false);
    setPaying(null);
    setPayAmount('');
    await load();
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingTop: insets.top + 10, paddingHorizontal: spacing.lg, gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text }}>{t('customers.title')}</Text>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('dues.customers')}: {dues.customerCount}</Text>
            </View>
            <Button compact title={t('customers.new')} icon="person-add" onPress={() => router.push('/customer/new')} />
          </Row>
          <View style={[styles.search, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Ionicons name="search" size={18} color={theme.textMuted} />
            <TextInput value={query} onChangeText={setQuery} placeholder={t('customers.searchPlaceholder')} placeholderTextColor={theme.textMuted} style={{ flex: 1, color: theme.text, fontSize: 15, paddingVertical: 8 }} />
          </View>
        </View>

        <Card style={{ marginHorizontal: spacing.lg, marginTop: 12, backgroundColor: theme.warningSoft, borderColor: theme.warning }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('dues.total')}</Text>
          <Text style={{ fontSize: 32, fontWeight: '900', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(dues.totalMinor, currency)}</Text>
          <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 6 }}>
            <Badge tone="neutral" label={`${t('dues.agingCurrent')}: ${formatMoney(aging.current, currency, { compact: true })}`} />
            <Badge tone="info" label={`${t('dues.aging1to7')}: ${formatMoney(aging.d1_7, currency, { compact: true })}`} />
            <Badge tone="warning" label={`${t('dues.aging8to30')}: ${formatMoney(aging.d8_30, currency, { compact: true })}`} />
            <Badge tone="danger" label={`${t('dues.aging30plus')}: ${formatMoney(aging.d30plus, currency, { compact: true })}`} />
          </Row>
        </Card>

        <Row gap={8} style={{ paddingHorizontal: spacing.lg, marginTop: 12 }}>
          <Chip label={t('customers.duesOnly')} selected={duesOnly} onPress={() => setDuesOnly(true)} />
          <Chip label={t('common.all')} selected={!duesOnly} onPress={() => setDuesOnly(false)} />
        </Row>

        <View style={{ padding: spacing.lg, gap: 10 }}>
          {filtered.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title={duesOnly ? t('dues.empty') : t('customers.empty')}
              action={<Button compact title={t('customers.new')} icon="add" onPress={() => router.push('/customer/new')} />}
            />
          ) : null}
          {filtered.map((c) => (
            <Card key={c.id} style={{ padding: spacing.md, gap: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }} numberOfLines={1}>{c.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{c.phone ?? '—'}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: c.balanceMinor > 0 ? theme.danger : theme.success, fontVariant: ['tabular-nums'] }}>
                    {formatMoney(c.balanceMinor, currency)}
                  </Text>
                  <Text style={{ fontSize: 10, color: theme.textMuted }}>{t('customers.balance')}</Text>
                </View>
              </Row>
              <Row gap={8} style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <Pressable onPress={() => sendReminder(c)} style={[styles.pill, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}>
                  <Ionicons name="logo-whatsapp" size={13} color={theme.success} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('customers.reminder')}</Text>
                </Pressable>
                <Pressable onPress={() => { setPaying(c); setPayAmount((c.balanceMinor / 100).toString()); }} style={[styles.pill, { borderColor: theme.primary, backgroundColor: theme.primarySoft }]}>
                  <Ionicons name="cash-outline" size={13} color={theme.primary} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primary }}>{t('customers.recordPayment')}</Text>
                </Pressable>
                <IconButton icon="chevron-forward" size={16} onPress={() => router.push(`/customer/${c.id}`)} />
              </Row>
            </Card>
          ))}
        </View>
      </ScrollView>

      {paying ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: theme.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, gap: 12, borderWidth: 1, borderColor: theme.border }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>{paying.name}</Text>
            <IconButton icon="close" onPress={() => setPaying(null)} />
          </Row>
          <Field
            label={t('customers.paymentAmount')}
            value={payAmount}
            onChangeText={setPayAmount}
            keyboardType="decimal-pad"
            autoFocus
          />
          <Row gap={10}>
            <Button compact title={t('action.cancel')} variant="secondary" onPress={() => setPaying(null)} style={{ flex: 1 }} />
            <Button compact title={t('action.save')} onPress={savePayment} loading={busy} disabled={busy} style={{ flex: 2 }} />
          </Row>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 12, minHeight: 46 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1 },
});
