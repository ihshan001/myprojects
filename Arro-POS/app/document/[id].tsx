/**
 * Document detail — review a quote/challan/invoice and convert it into a real
 * sale. Conversion is the only path that touches stock, and it happens once.
 */

import { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../../src/db';
import {
  deleteDocument, getDocument, getDocumentItems, markDocumentConverted, setDocumentStatus,
} from '../../src/db/repositories/documents';
import { createSale } from '../../src/db/repositories';
import { formatMoney } from '../../src/core/money';
import { useAppStore } from '../../src/state/useAppStore';
import { Badge, Button, Card, ErrorBanner, IconButton, KeyValue, Row, Screen, SectionTitle, TextButton } from '../../src/ui/components';
import { spacing, useTheme } from '../../src/theme';
import { formatDate } from '../../src/lib/format';
import type { BusinessDocument, DocumentItem } from '../../src/core/types';
import type { CartLine } from '../../src/core/cart';

import { runAction } from '../../src/lib/runAction';
import { currentStaffName } from '../../src/state/useSession';
export default function DocumentDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [doc, setDoc] = useState<BusinessDocument | null>(null);
  const [items, setItems] = useState<DocumentItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const db = await getDatabase();
    setDoc(await getDocument(db, id));
    setItems(await getDocumentItems(db, id));
  }, [id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  /** Turn the document lines into a paid sale at the document's prices. */
  const convert = async () => {
    if (!business || !doc) return;
    await runAction(async () => {
      const db = await getDatabase();
      const costs = new Map<string, number>();
      for (const it of items) {
        if (!it.productId || costs.has(it.productId)) continue;
        const p = await db.get<{ cost_minor: number }>('SELECT cost_minor FROM product WHERE id = ?', it.productId);
        costs.set(it.productId, Number(p?.cost_minor ?? 0));
      }
      const lines: CartLine[] = items.map((it, i) => ({
        key: `${it.id}-${i}`,
        productId: it.productId,
        name: it.name,
        unit: it.unit,
        qtyMilli: it.qtyMilli,
        unitPriceMinor: it.unitPriceMinor,
        discountMinor: it.discountMinor,
        costMinor: it.productId ? (costs.get(it.productId) ?? 0) : 0,
        vatRateBp: business.defaultVatRateBp,
        vatMode: business.vatMode,
      }));
      const sale = await createSale(db, {
        businessId: business.id,
        customerId: doc.customerId,
        lines,
        billDiscountMinor: 0,
        chargeMinor: 0,
        note: `${doc.number} converted`,
        staffName: currentStaffName(),
        // A conversion records the money as taken; a challan converted to an
        // invoice this way is a counter sale.
        payments: [{ method: 'cash', amountMinor: doc.totalMinor }],
      });
      await markDocumentConverted(db, doc.id, sale.id);
      await load();
      router.push(`/receipt/${sale.id}?fresh=1`);
    }, {
      setBusy,
      onError: setErr,
    });
  };

  const remove = () => {
    if (!doc) return;
    Alert.alert(t('documents.deleteTitle'), t('documents.deleteBody'), [
      { text: t('action.cancel'), style: 'cancel' },
      {
        text: t('action.delete'), style: 'destructive',
        onPress: () => void (async () => {
          const db = await getDatabase();
          await deleteDocument(db, doc.id);
          router.back();
        })(),
      },
    ]);
  };

  if (!doc) return null;
  const canConvert = doc.status !== 'converted' && doc.status !== 'cancelled';

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text }}>{doc.number}</Text>
          <Text style={{ fontSize: 11, color: theme.textMuted }}>{t(`documents.kind.${doc.kind}`)} · {formatDate(doc.createdAt)}</Text>
        </View>
        <Badge tone={doc.status === 'converted' ? 'success' : doc.status === 'cancelled' ? 'danger' : 'neutral'} label={t(`documents.status.${doc.status}`)} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + 110 }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 8 }}>
          <KeyValue label={t('documents.customer')} value={doc.customerName ?? t('common.walkIn')} strong />
          {doc.validUntil ? <KeyValue label={t('documents.validUntil')} value={formatDate(doc.validUntil)} /> : null}
          {doc.note ? <KeyValue label={t('common.notes')} value={doc.note} /> : null}
        </Card>

        <SectionTitle title={t('documents.items')} icon="cube-outline" />
        {items.map((it) => (
          <Card key={it.id} style={{ padding: spacing.md }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{it.name}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>
                  {(it.qtyMilli / 1000).toFixed(2)} {it.unit} × {formatMoney(it.unitPriceMinor, currency)}
                </Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                {formatMoney(it.lineTotalMinor, currency)}
              </Text>
            </Row>
          </Card>
        ))}

        <Card style={{ gap: 6 }}>
          <KeyValue label={t('documents.total')} value={formatMoney(doc.totalMinor, currency)} strong />
        </Card>

        {doc.kind === 'estimate' && canConvert ? (
          <TextButton title={t('documents.markSent')} icon="send-outline" onPress={() => void (async () => {
            const db = await getDatabase();
            await setDocumentStatus(db, doc.id, 'sent');
            await load();
          })()} />
        ) : null}
        <TextButton title={t('action.delete')} icon="trash-outline" tone="danger" onPress={remove} />
      </ScrollView>

      {canConvert ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.surface }}>
          <Button title={t('documents.convert')} icon="arrow-forward-circle-outline" onPress={convert} loading={busy} disabled={busy || items.length === 0} />
        </View>
      ) : null}
    </Screen>
  );
}
