/**
 * App lock — a PIN gate on this device.
 *
 * Deliberately honest about what it is: a convenience lock for a shared
 * counter phone, not encryption. The database is not encrypted at rest, so
 * anyone with the device files can still read it. The PIN is salted+hashed so
 * it is not readable from the settings table.
 */

import { useEffect, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../src/db';
import { getSetting, setSetting } from '../src/db/repositories/backoffice';
import { hashPin, verifyPin } from '../src/lib/pin';
import { Button, Card, Field, IconButton, KeyValue, Row, Screen, TextButton } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

import { runAction } from '../src/lib/runAction';
const PIN_KEY = 'security.pin_hash';
const LOCK_KEY = 'security.lock_enabled';

export default function LockScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [enabled, setEnabled] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [current, setCurrent] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const db = await getDatabase();
      setEnabled((await getSetting(db, LOCK_KEY)) === 'true');
      setHasPin(Boolean(await getSetting(db, PIN_KEY)));
    })();
  }, []);

  const savePin = async () => {
    if (pin.length < 4) { setStatus(t('lock.tooShort')); return; }
    if (pin !== confirm) { setStatus(t('lock.mismatch')); return; }
    // Changing an existing PIN requires the old one.
    if (hasPin) {
      const db0 = await getDatabase();
      const stored = await getSetting(db0, PIN_KEY);
      if (!stored || !(await verifyPin(current, stored))) { setStatus(t('lock.wrongPin')); return; }
    }
    await runAction(async () => {
      const db = await getDatabase();
      await setSetting(db, PIN_KEY, await hashPin(pin));
      await setSetting(db, LOCK_KEY, 'true');
      setEnabled(true); setHasPin(true);
      setPin(''); setConfirm(''); setCurrent('');
      setStatus(t('lock.saved'));
    }, { onError: setStatus });
  };

  const toggle = async (value: boolean) => {
    if (value && !hasPin) { setStatus(t('lock.setPinFirst')); return; }
    await runAction(async () => {
      const db = await getDatabase();
      await setSetting(db, LOCK_KEY, value ? 'true' : 'false');
      setEnabled(value);
    }, { onError: setStatus });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('lock.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{t('lock.enable')}</Text>
            <Switch value={enabled} onValueChange={(v) => void toggle(v)} trackColor={{ true: theme.primary }} />
          </Row>
          <KeyValue label={t('lock.status')} value={enabled ? t('lock.on') : t('lock.off')} />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>
            {hasPin ? t('lock.changePin') : t('lock.setPin')}
          </Text>
          {hasPin ? <Field label={t('lock.current')} value={current} onChangeText={setCurrent} keyboardType="number-pad" secureTextEntry /> : null}
          <Field label={t('lock.newPin')} value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry hint={t('lock.pinHint')} />
          <Field label={t('lock.confirmPin')} value={confirm} onChangeText={setConfirm} keyboardType="number-pad" secureTextEntry />
          <Button title={t('action.save')} onPress={savePin} icon="lock-closed-outline" />
          {status ? <Text style={{ fontSize: 12, color: status === t('lock.saved') ? theme.success : theme.danger }}>{status}</Text> : null}
        </Card>

        <Card style={{ gap: 6, backgroundColor: theme.warningSoft, borderColor: theme.warning }}>
          <Row gap={8}>
            <Ionicons name="information-circle" size={16} color={theme.warning} />
            <Text style={{ fontSize: 12, color: theme.textSoft, flex: 1 }}>{t('lock.caveat')}</Text>
          </Row>
        </Card>

        <TextButton title={t('lock.staffPins')} icon="people-outline" onPress={() => router.push('/staff')} />
      </ScrollView>
    </Screen>
  );
}
