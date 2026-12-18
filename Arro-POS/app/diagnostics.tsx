/**
 * Diagnostics — a real health check you can read out over the phone.
 *
 * It runs SQLite's own integrity check rather than reporting "looks fine".
 * A half-written page after a power cut is invisible until the database
 * refuses to open, so this is the one screen that can catch it in advance.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { runDiagnostics, type Diagnostics } from '../src/db/repositories/operations';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, ErrorBanner, IconButton, KeyValue, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

function bytes(n: number | null): string {
  if (n === null) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export default function DiagnosticsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [data, setData] = useState<Diagnostics | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = useCallback(async () => {
    if (!business) return;
    await runAction(async () => {
      const db = await getDatabase();
      setData(await runDiagnostics(db, business.id));
    }, { setBusy, onError: setErr });
  }, [business]);

  useFocusEffect(useCallback(() => { void run(); }, [run]));

  const healthy = data?.integrity === 'ok';

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('diagnostics.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Card style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>{t('diagnostics.health')}</Text>
            {data ? <Badge tone={healthy ? 'success' : 'danger'} label={data.integrity} /> : null}
          </Row>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('diagnostics.integrityNote')}</Text>
        </Card>

        {data ? (
          <Card style={{ gap: 6 }}>
            <KeyValue label={t('diagnostics.schemaVersion')} value={String(data.schemaVersion)} />
            <KeyValue label={t('diagnostics.tables')} value={String(data.tables)} />
            <KeyValue label={t('diagnostics.dbSize')} value={bytes(data.dbSizeBytes)} />
            <KeyValue label={t('diagnostics.pendingSync')} value={String(data.pendingSync)} />
            <KeyValue label={t('diagnostics.lastActivity')} value={data.lastActivity?.slice(0, 16).replace('T', ' ') ?? '—'} />
          </Card>
        ) : null}

        {data ? (
          <Card style={{ gap: 6 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('diagnostics.recordCounts')}</Text>
            {Object.entries(data.counts).map(([k, v]) => (
              <KeyValue key={k} label={t(`diagnostics.table.${k}`, k)} value={String(v)} />
            ))}
          </Card>
        ) : null}

        <Button title={t('diagnostics.runAgain')} onPress={() => void run()} disabled={busy} loading={busy} />
        <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('diagnostics.howToUse')}</Text>
      </ScrollView>
    </Screen>
  );
}
