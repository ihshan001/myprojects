/**
 * Documents hub — estimates, challans and invoices in one place, because they
 * are the same object at different stages. Converting one creates a real sale.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { documentCounts, listDocuments } from '../src/db/repositories/documents';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Card, Chip, EmptyState, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { BusinessDocument, DocumentKind } from '../src/core/types';

const KINDS: DocumentKind[] = ['estimate', 'challan', 'invoice'];

export default function DocumentsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ kind?: string }>();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [kind, setKind] = useState<DocumentKind>((params.kind as DocumentKind) ?? 'estimate');
  const [docs, setDocs] = useState<BusinessDocument[]>([]);
  const [counts, setCounts] = useState<Record<DocumentKind, number>>({ estimate: 0, challan: 0, invoice: 0 });

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setDocs(await listDocuments(db, business.id, kind));
    setCounts(await documentCounts(db, business.id));
  }, [business, kind]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('documents.title')}</Text>
        <IconButton icon="add" tone="primary" onPress={() => router.push(`/document/new?kind=${kind}`)} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 8, paddingBottom: 4 }}>
        {KINDS.map((k) => (
          <Chip key={k} label={`${t(`documents.kind.${k}`)}${counts[k] ? ` (${counts[k]})` : ''}`} selected={kind === k} onPress={() => setKind(k)} />
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }}>
        {docs.length === 0 ? (
          <EmptyState icon="document-text-outline" title={t('documents.empty')} body={t(`documents.emptyBody.${kind}`)} />
        ) : (
          docs.map((d) => (
            <Card key={d.id} style={{ padding: spacing.md, gap: 6 }} onPress={() => router.push(`/document/${d.id}`)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{d.number}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {d.customerName ?? t('common.walkIn')} · {formatDate(d.createdAt)}
                  </Text>
                </View>
                <Badge tone={d.status === 'converted' ? 'success' : d.status === 'cancelled' ? 'danger' : 'neutral'} label={t(`documents.status.${d.status}`)} />
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('documents.total')}</Text>
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(d.totalMinor, currency)}</Text>
              </Row>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
