/**
 * Staff sign-in — who is at the counter right now.
 *
 * The staff table has carried a `pin` column since the first schema and nothing
 * ever read it, so every sale was attributed to "Owner". This screen makes the
 * staff record mean something: a cashier picks their name, enters the PIN, and
 * the rest of the app knows who is acting.
 *
 * The PIN is the same salted hash the app lock uses, so a PIN is never stored
 * in a form that can be read back.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import { hashPin, verifyPin } from '../src/lib/pin';
import { runAction } from '../src/lib/runAction';
import { useSession } from '../src/state/useSession';
import { Button, Card, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import type { Staff } from '../src/core/types';

export default function LoginScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const signIn = useSession((s) => s.signIn);
  const current = useSession((s) => s.staff);

  const [staff, setStaff] = useState<Staff[]>([]);
  const [selected, setSelected] = useState<Staff | null>(null);
  const [pin, setPin] = useState('');
  const [setupPin, setSetupPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = await getDatabase();
    const rows = await db.all<Record<string, never>>(
      'SELECT * FROM staff WHERE active = 1 ORDER BY name',
    );
    setStaff((rows as unknown as {
      id: string; business_id: string; name: string; role: string; pin: string | null;
      salary_minor: number; active: number; created_at: string;
    }[]).map((r) => ({
      id: r.id,
      businessId: r.business_id,
      name: r.name,
      role: r.role,
      pin: r.pin,
      salaryMinor: Number(r.salary_minor),
      active: Number(r.active) === 1,
      createdAt: r.created_at,
    } as unknown as Staff)));
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const enter = async () => {
    if (!selected) return;
    await runAction(async () => {
      // A staff member with no PIN yet sets one the first time they sign in.
      if (!selected.pin) {
        if (setupPin.length < 4) { setErr(t('login.pinTooShort')); return; }
        const db = await getDatabase();
        await db.run('UPDATE staff SET pin = ?, updated_at = ? WHERE id = ?',
          [await hashPin(setupPin), new Date().toISOString(), selected.id]);
        signIn(selected);
        setSetupPin('');
        router.replace('/(tabs)');
        return;
      }

      if (!(await verifyPin(pin, selected.pin))) {
        setErr(t('login.wrongPin'));
        setPin('');
        return;
      }
      signIn(selected);
      setPin('');
      router.replace('/(tabs)');
    }, { setBusy, onError: setErr });
  };

  if (current) {
    return (
      <Screen>
        <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconButton icon="arrow-back" onPress={() => router.back()} />
          <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('login.title')}</Text>
        </View>
        <View style={{ padding: spacing.lg, gap: 12 }}>
          <Card style={{ gap: 6 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>{current.name}</Text>
            <Text style={{ fontSize: 12, color: theme.textMuted }}>{t(`staff.role.${current.role}`, current.role)}</Text>
          </Card>
          <Button title={t('login.signOut')} variant="secondary" onPress={() => { useSession.getState().signOut(); }} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('login.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('login.intro')}</Text>

        {staff.length === 0 ? (
          <Card><Text style={{ fontSize: 13, color: theme.textMuted }}>{t('login.noStaff')}</Text></Card>
        ) : (
          <Card style={{ gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('login.who')}</Text>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {staff.map((s) => (
                <Button
                  key={s.id}
                  compact
                  title={s.name}
                  variant={selected?.id === s.id ? 'primary' : 'ghost'}
                  onPress={() => { setSelected(s); setPin(''); setSetupPin(''); setErr(null); }}
                />
              ))}
            </Row>
          </Card>
        )}

        {selected ? (
          <Card style={{ gap: 10 }}>
            {selected.pin ? (
              <Field label={t('login.pin')} value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry />
            ) : (
              <>
                <Text style={{ fontSize: 12, color: theme.textSoft }}>{t('login.firstTime')}</Text>
                <Field label={t('login.setPin')} value={setupPin} onChangeText={setSetupPin} keyboardType="number-pad" secureTextEntry />
              </>
            )}
            <Button title={t('login.enter')} onPress={() => void enter()} disabled={busy} loading={busy} />
          </Card>
        ) : null}

        <Text style={{ fontSize: 11, color: theme.textMuted }}>{t('login.honesty')}</Text>
      </ScrollView>
    </Screen>
  );
}
