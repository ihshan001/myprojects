/**
 * Closing a day — count the till, record the difference, say why.
 *
 * The expected figure comes from the day's sales; the counted figure comes from
 * a human. The difference between them is stored exactly as it is. It is not
 * adjusted to zero, because a shop that cannot see its shortfalls cannot fix
 * them.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../../src/db';
import { daySummary } from '../../src/db/repositories';
import { endOfDayIso, parseLocalDay, startOfDayIso } from '../../src/lib/format';
import { closeDay, getDayClosing, type DayClosing } from '../../src/db/repositories/operations';
import { formatMoney, parseMoney } from '../../src/core/money';
import { useAppStore } from '../../src/state/useAppStore';
import { currentStaffName } from '../../src/state/useSession';
import { runAction } from '../../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, Field, IconButton, KeyValue, Row, Screen, SectionTitle } from '../../src/ui/components';
import { spacing, useTheme } from '../../src/theme';

export default function ClosingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const day = id ?? new Date().toISOString().slice(0, 10);

  const [expected, setExpected] = useState(0);
  const [sales, setSales] = useState(0);
  const [existing, setExisting] = useState<DayClosing | null>(null);
  const [counted, setCounted] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    // Expected cash is what the day actually collected, not what it billed -
    // credit sales put nothing in the till.
    const localDay = parseLocalDay(day);
    const summary = await daySummary(db, business.id, startOfDayIso(localDay), endOfDayIso(localDay));
    setExpected(summary.collectedMinor);
    setSales(summary.salesCount);

    const prev = await getDayClosing(db, business.id, day);
    setExisting(prev);
    if (prev) {
      setCounted((prev.countedMinor / 100).toFixed(2));
      setNote(prev.note ?? '');
    }
  }, [business, day]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const countedMinor = parseMoney(counted);
  const difference = countedMinor - expected;

  const save = async () => {
    if (!business) return;
    await runAction(async () => {
      const db = await getDatabase();
      await closeDay(db, {
        businessId: business.id,
        day,
        countedMinor,
        expectedMinor: expected,
        note: note.trim() || null,
        closedBy: currentStaffName(),
      });
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('closing.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Card style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('closing.day')}</Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{day}</Text>
          </Row>
          {existing ? <Badge tone="success" label={t('closing.alreadyClosed')} /> : null}
        </Card>

        <SectionTitle title={t('closing.expected')} />
        <Card style={{ gap: 6 }}>
          <KeyValue label={t('closing.salesCount', { count: sales })} value="" />
          <KeyValue label={t('closing.expectedCash')} value={formatMoney(expected, currency)} />
          <Text style={{ fontSize: 11, lineHeight: 17, color: theme.textMuted }}>{t('closing.expectedBody')}</Text>
        </Card>

        <SectionTitle title={t('closing.counted')} />
        <Card style={{ gap: 10 }}>
          <Field label={t('closing.countedLabel')} value={counted} onChangeText={setCounted} keyboardType="decimal-pad" placeholder="0.00" />
          <Field label={t('closing.note')} value={note} onChangeText={setNote} placeholder={t('closing.notePlaceholder')} />
          {counted.trim() ? (
            <Card style={{ backgroundColor: theme.surfaceAlt, gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{t('closing.difference')}</Text>
                <Text style={{ fontSize: 16, fontWeight: '900', color: difference === 0 ? theme.success : theme.danger }}>
                  {formatMoney(difference, currency)}
                </Text>
              </Row>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>
                {difference === 0 ? t('closing.matches') : difference < 0 ? t('closing.short') : t('closing.over')}
              </Text>
            </Card>
          ) : null}
          <Button
            title={existing ? t('closing.reclose') : t('closing.close')}
            onPress={() => void save()}
            loading={busy}
            disabled={busy || !counted.trim()}
          />
        </Card>

        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 11, lineHeight: 17, color: theme.textMuted }}>{t('closing.honesty')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
