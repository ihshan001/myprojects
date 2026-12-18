/** Serial numbers — tracked units in stock and where they went. */

import { useCallback, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { addSerials, listSerials } from '../src/db/repositories/stock';
import { listProducts } from '../src/db/repositories';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Row, Screen } from '../src/ui/components';
import { radius, spacing, useTheme } from '../src/theme';
import { formatDate } from '../src/lib/format';
import type { Product, Serial } from '../src/core/types';

export default function SerialsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [serials, setSerials] = useState<Serial[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setSerials(await listSerials(db, business.id));
    setProducts(await listProducts(db, { businessId: business.id, limit: 300 }));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !productId || !text.trim()) return;
    setBusy(true);
    try {
      const db = await getDatabase();
      await addSerials(db, business.id, productId, text.split('\n'));
      setText('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const nameOf = (id: string) => products.find((p) => p.id === id)?.name ?? '—';

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('serials.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('serials.add')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {products.slice(0, 40).map((p) => (
              <Chip key={p.id} label={p.name} selected={productId === p.id} onPress={() => setProductId(p.id)} />
            ))}
          </ScrollView>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder={t('serials.placeholder')}
            placeholderTextColor={theme.textMuted}
            style={{ minHeight: 80, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 10, color: theme.text, backgroundColor: theme.surfaceAlt }}
          />
          <Button title={t('serials.save')} onPress={add} loading={busy} disabled={busy || !productId || !text.trim()} icon="barcode-outline" />
        </Card>

        {serials.length === 0 ? (
          <EmptyState icon="barcode-outline" title={t('serials.empty')} body={t('serials.emptyBody')} />
        ) : (
          serials.map((s) => (
            <Card key={s.id} style={{ padding: spacing.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{s.serial}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{nameOf(s.productId)}{s.soldAt ? ` · ${formatDate(s.soldAt)}` : ''}</Text>
                </View>
                <Badge tone={s.status === 'in_stock' ? 'success' : s.status === 'sold' ? 'info' : 'neutral'} label={t(`serials.status.${s.status}`)} />
              </Row>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
