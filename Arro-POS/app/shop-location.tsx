/**
 * Shop location — the coordinates printed on invoices and used by the
 * "near the shop" delivery zone, plus a human-readable landmark for staff and
 * customers who do not read coordinates.
 *
 * Capturing GPS would need expo-location and a location permission; the app
 * deliberately blocks location permissions (see app.json blockedPermissions),
 * so the position is entered or pasted here instead. `parseCoordinates` accepts
 * the format Google Maps produces, which is how a shop owner actually gets the
 * numbers.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { getSetting, setSetting } from '../src/db/repositories/backoffice';
import { parseCoordinates, formatCoordinates } from '../src/lib/geo';
import { runAction } from '../src/lib/runAction';
import { Button, Card, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

const LAT_KEY = 'shop_lat';
const LNG_KEY = 'shop_lng';
const LANDMARK_KEY = 'shop_landmark';

export default function ShopLocationScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [coords, setCoords] = useState('');
  const [landmark, setLandmark] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = await getDatabase();
    const lat = await getSetting(db, LAT_KEY);
    const lng = await getSetting(db, LNG_KEY);
    const mark = await getSetting(db, LANDMARK_KEY);
    setCoords(lat && lng ? formatCoordinates(Number(lat), Number(lng)) : '');
    setLandmark(mark ?? '');
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    const trimmed = coords.trim();
    // Empty is allowed and means "no location set".
    const parsed = trimmed ? parseCoordinates(trimmed) : null;
    if (trimmed && !parsed) { setErr(t('location.badFormat')); return; }

    await runAction(async () => {
      const db = await getDatabase();
      await setSetting(db, LAT_KEY, parsed ? String(parsed.lat) : '');
      await setSetting(db, LNG_KEY, parsed ? String(parsed.lng) : '');
      await setSetting(db, LANDMARK_KEY, landmark.trim());
      setSaved(true);
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('location.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />

        <Card style={{ gap: 10 }}>
          <Field
            label={t('location.coordinates')}
            value={coords}
            onChangeText={(v) => { setCoords(v); setSaved(false); }}
            placeholder="6.9319, 79.8478"
            hint={t('location.coordinatesHint')}
            keyboardType="numbers-and-punctuation"
          />
          <Field
            label={t('location.landmark')}
            value={landmark}
            onChangeText={(v) => { setLandmark(v); setSaved(false); }}
            hint={t('location.landmarkHint')}
          />
          <Button title={t('action.save')} onPress={() => void save()} disabled={busy} />
          {saved ? <Text style={{ fontSize: 12, color: theme.success }}>{t('location.saved')}</Text> : null}
        </Card>

        <Row gap={8} style={{ alignItems: 'flex-start' }}>
          <Text style={{ fontSize: 11, color: theme.textMuted, flex: 1 }}>{t('location.privacy')}</Text>
        </Row>
      </ScrollView>
    </Screen>
  );
}
