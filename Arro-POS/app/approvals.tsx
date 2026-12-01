/**
 * Approvals — a second person signs off on something risky.
 *
 * The queue is only useful if the risky action actually asks for it. Callers
 * use requestApproval() and then check the decision; until someone approves,
 * the action stays blocked. Right now this is used for discounts above the
 * shop's threshold and for voids.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { decideApproval, listApprovals, requestApproval, type Approval } from '../src/db/repositories/operations';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { runAction } from '../src/lib/runAction';
import { Badge, Button, Card, EmptyState, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

const KINDS = ['discount', 'void', 'refund', 'stock_write_off', 'other'] as const;

export default function ApprovalsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [pending, setPending] = useState<Approval[]>([]);
  const [decided, setDecided] = useState<Approval[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setPending(await listApprovals(db, business.id, 'pending'));
    setDecided([
      ...(await listApprovals(db, business.id, 'approved')).slice(0, 10),
      ...(await listApprovals(db, business.id, 'rejected')).slice(0, 10),
    ]);
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const decide = async (id: string, decision: 'approved' | 'rejected') => {
    await runAction(async () => {
      const db = await getDatabase();
      await decideApproval(db, id, decision, 'Owner');
      await load();
    }, { setBusy, onError: setErr });
  };

  /**
   * Lets the owner raise a request by hand. Staff flows call requestApproval()
   * directly; this is for recording a decision that happened at the counter.
   */
  const raise = async (kind: string, amountMinor: number | null, summary: string) => {
    if (!business) return;
    await runAction(async () => {
      const db = await getDatabase();
      await requestApproval(db, { businessId: business.id, kind, amountMinor, summary, requestedBy: 'Counter' });
      await load();
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('approvals.title')}</Text>
        {pending.length > 0 ? <Badge tone="warning" label={String(pending.length)} /> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('approvals.intro')}</Text>

        {pending.length === 0 ? (
          <EmptyState icon="checkmark-done-outline" title={t('approvals.none')} body={t('approvals.noneBody')} />
        ) : pending.map((a) => (
          <Card key={a.id} style={{ gap: 10 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{t(`approvals.kind.${a.kind}`, a.kind)}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>{a.createdAt.slice(0, 16).replace('T', ' ')}</Text>
              </View>
              {a.amountMinor !== null ? (
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{formatMoney(a.amountMinor, currency)}</Text>
              ) : null}
            </Row>
            {a.summary ? <Text style={{ fontSize: 13, color: theme.textSoft }}>{a.summary}</Text> : null}
            <Row gap={8}>
              <View style={{ flex: 1 }}>
                <Button compact title={t('approvals.approve')} onPress={() => void decide(a.id, 'approved')} disabled={busy} />
              </View>
              <View style={{ flex: 1 }}>
                <Button compact variant="ghost" title={t('approvals.reject')} onPress={() => void decide(a.id, 'rejected')} disabled={busy} />
              </View>
            </Row>
          </Card>
        ))}

        {pending.length > 0 ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('approvals.testNote')}</Text>
            {KINDS.slice(0, 3).map((k) => (
              <Button key={k} compact variant="ghost" title={t('approvals.raise', { kind: t(`approvals.kind.${k}`) })}
                onPress={() => void raise(k, null, t('approvals.raisedByOwner'))} disabled={busy} />
            ))}
          </Card>
        ) : null}

        {decided.length > 0 ? (
          <>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>{t('approvals.decided')}</Text>
            {decided.map((a) => (
              <Row key={a.id} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                <Text style={{ fontSize: 12, color: theme.textSoft, flex: 1 }} numberOfLines={1}>
                  {t(`approvals.kind.${a.kind}`, a.kind)}{a.summary ? ` · ${a.summary}` : ''}
                </Text>
                <Badge tone={a.status === 'approved' ? 'success' : 'danger'} label={t(`approvals.status.${a.status}`)} />
              </Row>
            ))}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
