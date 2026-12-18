/** Suppliers — who we buy from, and what we owe them. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../src/db';
import { listSuppliers } from '../src/db/repositories/procurement';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Card, EmptyState, IconButton, Row, Screen, TextButton } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Supplier } from '../src/core/types';

export default function SuppliersScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';
  const [list, setList] = useState<Supplier[]>([]);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listSuppliers(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const totalOwed = list.reduce((s, x) => s + Math.max(0, x.balanceMinor), 0);

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('suppliers.title')}</Text>
        <IconButton icon="add" tone="primary" onPress={() => router.push('/supplier/new')} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }}>
        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('suppliers.totalOwed')}</Text>
          <Text style={{ fontSize: 24, fontWeight: '900', color: totalOwed > 0 ? theme.danger : theme.text, fontVariant: ['tabular-nums'] }}>
            {formatMoney(totalOwed, currency)}
          </Text>
          <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('suppliers.count', { n: list.length })}</Text>
        </Card>

        <Row gap={8}>
          <TextButton title={t('suppliers.purchaseOrders')} icon="receipt-outline" onPress={() => router.push('/purchases')} />
          <TextButton title={t('suppliers.newSupplier')} icon="person-add-outline" tone="primary" onPress={() => router.push('/supplier/new')} />
        </Row>

        {list.length === 0 ? (
          <EmptyState icon="business-outline" title={t('suppliers.empty')} body={t('suppliers.emptyBody')} />
        ) : (
          list.map((s) => (
            <Card key={s.id} style={{ padding: spacing.md, gap: 6 }} onPress={() => router.push(`/supplier/${s.id}`)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{s.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {[s.contactName, s.phone].filter(Boolean).join(' · ') || t('suppliers.noContact')}
                  </Text>
                </View>
                {s.balanceMinor > 0 ? (
                  <Badge tone="danger" label={formatMoney(s.balanceMinor, currency)} />
                ) : (
                  <Badge tone="success" label={t('suppliers.settled')} />
                )}
              </Row>
              {s.paymentTerms ? (
                <Row gap={6}>
                  <Ionicons name="time-outline" size={12} color={theme.textMuted} />
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('suppliers.terms', { n: s.paymentTerms })}</Text>
                </Row>
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
