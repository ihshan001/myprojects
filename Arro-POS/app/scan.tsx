/**
 * Scan — point the camera at a barcode and see what it is.
 *
 * The bill screen already scans, but only into a bill. A shopkeeper standing in
 * front of a shelf often just wants to know the price, the stock and whether the
 * barcode is even on file - before deciding to sell, restock or reprint a label.
 * This screen answers that, and from the answer you can jump to the product, add
 * it to a bill, or print a fresh label.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { findByBarcode } from '../src/db/repositories';
import { formatMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { BarcodeScanner } from '../src/ui/BarcodeScanner';
import { Badge, Button, Card, EmptyState, IconButton, KeyValue, Row, Screen, SectionTitle } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Product } from '../src/core/types';

export default function ScanScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [checking, setChecking] = useState(false);
  const [history, setHistory] = useState<{ code: string; name: string | null }[]>([]);

  const lookup = useCallback(async (scanned: string) => {
    setOpen(false);
    setChecking(true);
    setCode(scanned);
    try {
      if (business) {
        const db = await getDatabase();
        const found = await findByBarcode(db, business.id, scanned);
        setProduct(found);
        setHistory((h) => [{ code: scanned, name: found?.name ?? null }, ...h.filter((x) => x.code !== scanned)].slice(0, 8));
      }
    } finally {
      setChecking(false);
    }
  }, [business]);

  // The scanner may be opened again from the result, so reset cleanly.
  useFocusEffect(useCallback(() => { setOpen(false); }, []));

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('scan.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('scan.intro')}</Text>

        <Button title={t('scan.open')} icon="scan-outline" onPress={() => setOpen(true)} />

        {checking ? <Card><Text style={{ fontSize: 13, color: theme.textMuted }}>{t('scan.checking')}</Text></Card> : null}

        {code && !checking ? (
          product ? (
            <>
              <SectionTitle title={t('scan.found')} />
              <Card style={{ gap: 8 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, flex: 1 }}>{product.name}</Text>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{formatMoney(product.priceMinor, currency)}</Text>
                </Row>
                <KeyValue label={t('scan.barcode')} value={code} />
                <KeyValue label={t('scan.sku')} value={product.sku ?? '—'} />
                <KeyValue
                  label={t('scan.stock')}
                  value={product.trackStock ? (product.stockMilli / 1000).toFixed(2) : t('scan.notTracked')}
                />
                {product.trackStock && product.stockMilli <= product.lowStockMilli ? (
                  <Badge tone="warning" label={t('scan.low')} />
                ) : null}
                {!product.active ? <Badge tone="neutral" label={t('scan.hidden')} /> : null}
                <Row gap={8}>
                  <View style={{ flex: 1 }}>
                    <Button compact title={t('scan.openProduct')} onPress={() => router.push(`/product/${product.id}`)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button compact variant="ghost" title={t('scan.again')} onPress={() => setOpen(true)} />
                  </View>
                </Row>
              </Card>
            </>
          ) : (
            <>
              <SectionTitle title={t('scan.notFound')} />
              <Card style={{ gap: 8 }}>
                <Text style={{ fontSize: 13, color: theme.text }}>{code}</Text>
                <Text style={{ fontSize: 12, lineHeight: 18, color: theme.textMuted }}>{t('scan.notFoundBody')}</Text>
                <Row gap={8}>
                  <View style={{ flex: 1 }}>
                    <Button compact title={t('scan.addProduct')} onPress={() => router.push('/product/new')} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button compact variant="ghost" title={t('scan.again')} onPress={() => setOpen(true)} />
                  </View>
                </Row>
              </Card>
            </>
          )
        ) : null}

        {!code && !checking ? (
          <EmptyState icon="barcode-outline" title={t('scan.empty')} body={t('scan.emptyBody')} />
        ) : null}

        {history.length > 0 ? (
          <>
            <SectionTitle title={t('scan.recent')} />
            {history.map((h) => (
              <Card key={h.code} style={{ gap: 2 }} onPress={() => void lookup(h.code)}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, color: theme.text, flex: 1 }}>{h.name ?? t('scan.unknown')}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{h.code}</Text>
                </Row>
              </Card>
            ))}
          </>
        ) : null}
      </ScrollView>

      <BarcodeScanner
        visible={open}
        onClose={() => setOpen(false)}
        onScanned={(data) => void lookup(data)}
        message={t('scan.hint')}
      />
    </Screen>
  );
}
