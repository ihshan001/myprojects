/**
 * Bluetooth receipt printer — find one, keep it, test it.
 *
 * The OS print dialog in the app already works with any printer the phone can
 * see. This screen is for the other case: a cheap 58mm thermal printer that
 * only speaks ESC/POS over Bluetooth and appears in no print dialog at all.
 *
 * It says what failed at each step, because "printer not working" is not a
 * useful thing to be told while a customer waits.
 */

import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { getSetting, setSetting } from '../src/db/repositories/backoffice';
import { EscPosBuilder } from '../src/lib/escpos';
import {
  failureMessage, scanForPrinters, sendToPrinter, type BtPrinter,
} from '../src/lib/thermalPrinter';
import { Badge, Button, Card, EmptyState, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

const PRINTER_ID = 'printer.ble_id';
const PRINTER_NAME = 'printer.ble_name';

export default function PrinterScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [savedId, setSavedId] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const [found, setFound] = useState<BtPrinter[]>([]);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = await getDatabase();
    setSavedId(await getSetting(db, PRINTER_ID));
    setSavedName(await getSetting(db, PRINTER_NAME));
  }, []);

  useEffect(() => { void load(); }, [load]);

  const scan = async () => {
    setScanning(true);
    setStatus({ tone: 'info', text: t('printer.scanning') });
    try {
      const list = await scanForPrinters(8000);
      setFound(list);
      setStatus(
        list.length
          ? { tone: 'success', text: t('printer.foundCount', { count: list.length }) }
          : { tone: 'danger', text: t('printer.noneFound') },
      );
    } catch (e) {
      setStatus({ tone: 'danger', text: failureMessage(e instanceof Error ? e.message : String(e)) });
    } finally {
      setScanning(false);
    }
  };

  const choose = async (p: BtPrinter) => {
    const db = await getDatabase();
    await setSetting(db, PRINTER_ID, p.id);
    await setSetting(db, PRINTER_NAME, p.name);
    setSavedId(p.id);
    setSavedName(p.name);
    setStatus({ tone: 'success', text: t('printer.savedAs', { name: p.name }) });
  };

  const test = async () => {
    if (!savedId) return;
    setBusy(true);
    setStatus({ tone: 'info', text: t('printer.sending') });
    try {
      // A short receipt that exercises every command the real one uses, so a
      // successful test is evidence rather than a light blinking.
      const b = new EscPosBuilder('58');
      b.init().codePage(16).align('center').bold(true).size(3).line(t('printer.testTitle')).size(0).bold(false);
      b.align('left').divider();
      b.pair(t('printer.testLine'), 'Rs 1.00');
      b.divider().align('center').line(t('printer.testFooter'));
      b.feed(3).cut();
      await sendToPrinter(savedId, b.build());
      setStatus({ tone: 'success', text: t('printer.testOk') });
    } catch (e) {
      setStatus({ tone: 'danger', text: failureMessage(e instanceof Error ? e.message : String(e)) });
    } finally {
      setBusy(false);
    }
  };

  const forget = async () => {
    const db = await getDatabase();
    await setSetting(db, PRINTER_ID, '');
    await setSetting(db, PRINTER_NAME, '');
    setSavedId(null);
    setSavedName(null);
    setStatus(null);
  };

  const toneOf = (tone: 'success' | 'danger' | 'info') =>
    tone === 'success' ? theme.success : tone === 'danger' ? theme.danger : theme.textMuted;

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('printer.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('printer.intro')}</Text>

        <Card style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('printer.current')}</Text>
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>
                {savedName || t('printer.none')}
              </Text>
            </View>
            {savedId ? <Badge tone="success" label={t('printer.paired')} /> : null}
          </Row>
          {savedId ? (
            <Row gap={8}>
              <View style={{ flex: 1 }}><Button compact title={t('printer.test')} onPress={() => void test()} loading={busy} disabled={busy} /></View>
              <View style={{ flex: 1 }}><Button compact variant="ghost" title={t('printer.forget')} onPress={() => void forget()} disabled={busy} /></View>
            </Row>
          ) : null}
        </Card>

        <Button
          title={scanning ? t('printer.scanning') : t('printer.scan')}
          icon="bluetooth-outline"
          onPress={() => void scan()}
          loading={scanning}
          disabled={scanning}
        />

        {status ? (
          <Card style={{ gap: 4 }}>
            <Row gap={8} style={{ alignItems: 'center' }}>
              <Ionicons
                name={status.tone === 'success' ? 'checkmark-circle' : status.tone === 'danger' ? 'alert-circle' : 'time-outline'}
                size={18}
                color={toneOf(status.tone)}
              />
              <Text style={{ fontSize: 13, color: toneOf(status.tone), flex: 1 }}>{status.text}</Text>
            </Row>
          </Card>
        ) : null}

        {found.length === 0 && !scanning ? (
          <EmptyState icon="print-outline" title={t('printer.empty')} body={t('printer.emptyBody')} />
        ) : found.map((p) => (
          <Card key={p.id} style={{ gap: 6 }} onPress={() => void choose(p)}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }}>{p.name}</Text>
              {savedId === p.id ? <Badge tone="success" label={t('printer.chosen')} /> : <Button compact variant="ghost" title={t('printer.choose')} onPress={() => void choose(p)} />}
            </Row>
            <Text style={{ fontSize: 11, color: theme.textMuted }}>{p.id.slice(0, 17)}…</Text>
          </Card>
        ))}

        <Card style={{ gap: 4 }}>
          <Text style={{ fontSize: 11, lineHeight: 17, color: theme.textMuted }}>{t('printer.honesty')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
