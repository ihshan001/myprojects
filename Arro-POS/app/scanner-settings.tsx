/**
 * Scanner settings — choose the barcode formats the camera listens to.
 *
 * Every extra format costs scan time and adds a way to misread a label, so a
 * shop that only sells retail goods should not have QR and ITF-14 enabled.
 */

import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { ALL_BARCODE_TYPES, DEFAULT_FORMATS, readScannerFormats, writeScannerFormats, type BarcodeType } from '../src/lib/scannerConfig';
import { runAction } from '../src/lib/runAction';
import { spacing, useTheme } from '../src/theme';

const LABELS: Record<BarcodeType, string> = {
  ean13: 'EAN-13 (retail, most groceries)',
  ean8: 'EAN-8 (small packages)',
  upc_a: 'UPC-A (North America)',
  upc_e: 'UPC-E (compressed UPC)',
  code128: 'Code 128 (shipping, internal)',
  code39: 'Code 39 (industrial)',
  qr: 'QR code',
  itf14: 'ITF-14 (cartons)',
};

export default function ScannerSettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [chosen, setChosen] = useState<BarcodeType[]>(DEFAULT_FORMATS);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setChosen(await readScannerFormats());
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const toggle = (format: BarcodeType) => {
    setSaved(false);
    setChosen((prev) => (prev.includes(format)
      ? prev.filter((f) => f !== format)
      : [...prev, format]));
  };

  const save = async () => {
    await runAction(async () => {
      await writeScannerFormats(chosen);
      setSaved(true);
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('scanner.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('scanner.intro')}</Text>

        <Card style={{ gap: 2 }}>
          {ALL_BARCODE_TYPES.map((format) => {
            const on = chosen.includes(format);
            return (
              <Pressable
                key={format}
                onPress={() => toggle(format)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={({ pressed }) => ({
                  flexDirection: 'row', alignItems: 'center', gap: 10,
                  paddingVertical: 12, opacity: pressed ? 0.7 : 1,
                })}
              >
                <Ionicons
                  name={on ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={on ? theme.primary : theme.textMuted}
                />
                <Text style={{ flex: 1, fontSize: 14, color: theme.text }}>{LABELS[format]}</Text>
              </Pressable>
            );
          })}
        </Card>

        {chosen.length === 0 ? (
          <Text style={{ fontSize: 12, color: theme.danger }}>{t('scanner.needOne')}</Text>
        ) : null}

        <Row gap={8}>
          <View style={{ flex: 1 }}>
            <Button title={t('action.save')} onPress={() => void save()} disabled={busy || chosen.length === 0} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title={t('scanner.reset')} variant="secondary" onPress={() => { setChosen(DEFAULT_FORMATS); setSaved(false); }} disabled={busy} />
          </View>
        </Row>
        {saved ? <Text style={{ fontSize: 12, color: theme.success }}>{t('scanner.saved')}</Text> : null}
      </ScrollView>
    </Screen>
  );
}
