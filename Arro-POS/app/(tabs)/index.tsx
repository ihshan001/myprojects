/**
 * Home — the day at a glance: money in, dues, stock, and one-tap actions.
 */

import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../../src/db';
import { getSetting } from '../../src/db/repositories/backoffice';
import {
  daySummary, duesSummary, listSales, lowStockProducts, type DaySummary,
} from '../../src/db/repositories';
import { formatMoney } from '../../src/core/money';
import { startOfDayIso, endOfDayIso, formatTime, dateKey } from '../../src/lib/format';
import { useAppStore } from '../../src/state/useAppStore';
import { Badge, Card, EmptyState, Row, Screen, SectionTitle, StatTile, TextButton } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';
import type { Sale } from '../../src/core/types';

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const homeRefresh = useAppStore((s) => s.homeRefresh);
  const [summary, setSummary] = useState<DaySummary | null>(null);
  const [dues, setDues] = useState({ totalMinor: 0, customerCount: 0 });
  const [lowStock, setLowStock] = useState(0);
  const [customGreeting, setCustomGreeting] = useState('');
  const [recent, setRecent] = useState<Sale[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const currency = business?.currency ?? 'LKR';

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    const from = startOfDayIso();
    const to = endOfDayIso();
    const [sum, due, low, sales] = await Promise.all([
      daySummary(db, business.id, from, to),
      duesSummary(db, business.id),
      lowStockProducts(db, business.id),
      listSales(db, { businessId: business.id, limit: 5, status: ['paid', 'partial', 'credit', 'returned'] }),
    ]);
    setSummary(sum);
    setDues(due);
    setLowStock(low.length);
    setCustomGreeting(
      (await getSetting(db, 'home.custom_greeting_on')) === '1'
        ? (await getSetting(db, 'home.custom_greeting')) ?? ''
        : '',
    );
    setRecent(sales);
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load, homeRefresh]));

  useEffect(() => { void load(); }, [homeRefresh, load]);

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? t('home.greetingMorning') : hour < 17 ? t('home.greetingAfternoon') : t('home.greetingEvening');
  // A shop that sets its own greeting gets it; everyone else keeps the clock.
  const greeting = customGreeting ? customGreeting : timeGreeting;
  const netCash = (summary?.byMethod.cash ?? 0) - (summary?.expenseMinor ?? 0);

  const quick = [
    { key: 'sale', icon: 'add-circle' as const, label: t('home.newSale'), tone: theme.primary, onPress: () => router.push('/(tabs)/bill') },
    { key: 'dues', icon: 'wallet' as const, label: t('home.dues'), tone: theme.info, onPress: () => router.push('/dues') },
    { key: 'products', icon: 'cube' as const, label: t('nav.products'), tone: theme.success, onPress: () => router.push('/(tabs)/products') },
    { key: 'daybook', icon: 'book' as const, label: t('home.viewDayBook'), tone: theme.warning, onPress: () => router.push('/day-book') },
  ];

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={theme.primary} />}
      >
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, color: theme.textMuted, fontWeight: '600' }}>{greeting}</Text>
            <Text style={{ fontSize: 26, fontWeight: '900', color: theme.text, letterSpacing: -0.4 }} numberOfLines={1}>
              {business?.name ?? 'Arro POS'}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
              {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </Text>
          </View>
          <Pressable onPress={() => router.push('/settings')} style={{ padding: 10 }} accessibilityLabel={t('common.settings')}>
            <Ionicons name="settings-outline" size={23} color={theme.textSoft} />
          </Pressable>
        </View>

        <Card style={{ marginHorizontal: spacing.lg, marginTop: spacing.sm, backgroundColor: theme.primary, borderColor: theme.primary }}>
          <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '600' }}>{t('home.todaySales')}</Text>
          <Text style={{ color: '#fff', fontSize: 36, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -1 }}>
            {formatMoney(summary?.revenueMinor ?? 0, currency)}
          </Text>
          <Row style={{ marginTop: 6, justifyContent: 'space-between' }}>
            <View>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>{t('home.bills')}</Text>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>{summary?.salesCount ?? 0}</Text>
            </View>
            <View>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>{t('home.collected')}</Text>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>{formatMoney(summary?.collectedMinor ?? 0, currency, { compact: true })}</Text>
            </View>
            <View>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>{t('home.creditGiven')}</Text>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>{formatMoney(summary?.creditGivenMinor ?? 0, currency, { compact: true })}</Text>
            </View>
            <View>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>{t('home.netCash')}</Text>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>{formatMoney(netCash, currency, { compact: true })}</Text>
            </View>
          </Row>
        </Card>

        <View style={{ flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg, marginTop: spacing.md }}>
          <StatTile
            label={t('home.dues')}
            value={formatMoney(dues.totalMinor, currency, { compact: true })}
            sub={t('home.duesHint', { count: dues.customerCount })}
            icon="wallet-outline"
            tone="warning"
            onPress={() => router.push('/dues')}
          />
          <StatTile
            label={t('home.lowStock')}
            value={String(lowStock)}
            sub={t('home.lowStockHint', { count: lowStock })}
            icon="alert-circle-outline"
            tone="danger"
            onPress={() => router.push('/low-stock')}
          />
        </View>

        <SectionTitle title={t('home.quickActions')} icon="flash-outline" />
        <View style={styles.quickGrid}>
          {quick.map((q) => (
            <Pressable key={q.key} onPress={q.onPress} style={({ pressed }) => [styles.quickItem, {
              backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.7 : 1,
            }]}>
              <View style={[styles.quickIcon, { backgroundColor: theme.surfaceAlt }]}>
                <Ionicons name={q.icon} size={22} color={q.tone} />
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }} numberOfLines={2}>{q.label}</Text>
            </Pressable>
          ))}
        </View>

        <SectionTitle
          title={t('home.recentSales')}
          icon="time-outline"
          action={<TextButton title={t('action.viewAll')} tone="primary" onPress={() => router.push('/(tabs)/customers')} />}
        />
        {recent.length === 0 ? (
          <EmptyState icon="receipt-outline" title={t('home.noSales')} action={<TextButton title={t('home.newSale')} tone="primary" icon="add" onPress={() => router.push('/(tabs)/bill')} />} />
        ) : (
          <View style={{ marginHorizontal: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}>
            {recent.map((sale, idx) => (
              <Pressable
                key={sale.id}
                onPress={() => router.push(`/receipt/${sale.id}`)}
                style={({ pressed }) => ({
                  flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
                  borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: theme.border,
                  backgroundColor: pressed ? theme.surfaceAlt : 'transparent',
                })}
              >
                <View style={[styles.saleIcon, { backgroundColor: sale.status === 'credit' || sale.status === 'partial' ? theme.warningSoft : theme.successSoft }]}>
                  <Ionicons
                    name={sale.status === 'credit' || sale.status === 'partial' ? 'time-outline' : 'checkmark'}
                    size={16}
                    color={sale.status === 'credit' || sale.status === 'partial' ? theme.warning : theme.success}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                    {sale.customerName ?? t('common.walkIn')}
                  </Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {sale.number} · {dateKey(sale.createdAt) === dateKey(new Date().toISOString()) ? formatTime(sale.createdAt) : sale.createdAt.slice(0, 10)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                    {formatMoney(sale.totalMinor, currency)}
                  </Text>
                  <Badge
                    tone={sale.status === 'paid' ? 'success' : sale.status === 'credit' ? 'warning' : sale.status === 'partial' ? 'info' : 'neutral'}
                    label={t(
                      sale.status === 'paid' ? 'sales.statusPaid'
                        : sale.status === 'partial' ? 'sales.statusPartial'
                          : sale.status === 'credit' ? 'sales.statusCredit'
                            : sale.status === 'returned' ? 'sales.statusReturned'
                              : 'sales.statusVoid',
                    )}
                  />
                </View>
              </Pressable>
            ))}
          </View>
        )}

        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
          <Row gap={10} style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 12, color: theme.textMuted, flex: 1 }}>{t('common.synced')}</Text>
            <Badge tone="success" icon="cloud-done-outline" label={t('common.offline')} />
          </Row>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingHorizontal: spacing.lg },
  quickItem: { width: '47.6%', flexGrow: 1, borderRadius: radius.lg, borderWidth: 1, padding: 14, gap: 10 },
  quickIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  saleIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
