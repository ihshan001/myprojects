/** Staff — who works here, their role, and clocking in and out. */

import { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../src/db';
import { deleteStaff } from '../src/db/repositories/backoffice';
import { listAttendance, listStaff, saveStaff, toggleAttendance } from '../src/db/repositories/backoffice';
import { formatMoney, parseMoney } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { radius, spacing, useTheme } from '../src/theme';
import type { Attendance, Staff, StaffRole } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
const ROLES: StaffRole[] = ['owner', 'manager', 'cashier', 'accountant'];

export default function StaffScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';

  const [list, setList] = useState<Staff[]>([]);
  const [selected, setSelected] = useState<Staff | null>(null);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('cashier');
  const [pin, setPin] = useState('');
  const [salary, setSalary] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listStaff(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const openAttendance = async (s: Staff) => {
    setSelected(s);
    const db = await getDatabase();
    setAttendance(await listAttendance(db, s.id));
  };

  const add = async () => {
    if (!business || !name.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveStaff(db, {
        businessId: business.id, name: name.trim(), role,
        pin: pin.trim() || null, salaryMinor: salary ? parseMoney(salary) : null,
      });
      setName(''); setPin(''); setSalary('');
      await load();
    }, {
      setBusy,
      onError: setErr,
    });
  };

  const remove = async (id: string, name: string) => {
    Alert.alert(t('staff.removeTitle'), t('staff.removeBody', { name }), [
      { text: t('action.cancel'), style: 'cancel' },
      {
        text: t('action.delete'),
        style: 'destructive',
        onPress: () => void runAction(async () => {
          const db = await getDatabase();
          await deleteStaff(db, id);
          await load();
        }, { onError: setErr }),
      },
    ]);
  };

  const clock = async (s: Staff) => {
    const db = await getDatabase();
    await toggleAttendance(db, s.id);
    if (selected?.id === s.id) setAttendance(await listAttendance(db, s.id));
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('staff.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('staff.add')}</Text>
          <Field label={t('common.name')} value={name} onChangeText={setName} placeholder="Kamal Perera" />
          <Row gap={8}>
            <View style={{ flex: 1 }}><Field label={t('staff.pin')} value={pin} onChangeText={setPin} keyboardType="number-pad" placeholder="1234" /></View>
            <View style={{ flex: 1 }}><Field label={t('staff.salary')} value={salary} onChangeText={setSalary} keyboardType="decimal-pad" placeholder="0" /></View>
          </Row>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {ROLES.map((r) => (
              <Chip key={r} label={t(`staff.role.${r}`)} selected={role === r} onPress={() => setRole(r)} />
            ))}
          </ScrollView>
          <Button title={t('staff.save')} onPress={add} loading={busy} disabled={busy || !name.trim()} icon="person-add-outline" />
        </Card>

        {list.length === 0 ? (
          <EmptyState icon="id-card-outline" title={t('staff.empty')} body={t('staff.emptyBody')} />
        ) : (
          list.map((s) => (
            <Card key={s.id} style={{ padding: spacing.md, gap: 8 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{s.name}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>
                    {t(`staff.role.${s.role}`)}{s.salaryMinor ? ` · ${formatMoney(s.salaryMinor, currency)}` : ''}
                  </Text>
                </View>
                <Badge tone={s.active ? 'success' : 'neutral'} label={s.active ? t('staff.active') : t('staff.inactive')} />
              </Row>
              <Row gap={8}>
                <PressableMini icon="log-in-outline" label={t('staff.clock')} onPress={() => void clock(s)} />
                <PressableMini icon="calendar-outline" label={t('staff.attendance')} onPress={() => void openAttendance(s)} />
                <PressableMini icon="key-outline" label={t('menu.permissions')} onPress={() => router.push(`/staff-permissions?staffId=${s.id}&name=${encodeURIComponent(s.name)}`)} />
                <PressableMini icon="trash-outline" label={t('action.delete')} onPress={() => void remove(s.id, s.name)} />
              </Row>
              {selected?.id === s.id ? (
                <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 8 }}>
                  {attendance.length === 0 ? (
                    <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('staff.noAttendance')}</Text>
                  ) : (
                    attendance.slice(0, 8).map((a) => (
                      <Row key={a.id} style={{ justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: theme.textSoft }}>{a.day}</Text>
                        <Text style={{ fontSize: 12, color: theme.textMuted }}>
                          {a.minutes > 0 ? t('staff.hours', { h: (a.minutes / 60).toFixed(1) }) : (a.checkIn ? t('staff.clockedIn') : '—')}
                        </Text>
                      </Row>
                    ))
                  )}
                </View>
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function PressableMini({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderRelease={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.md, backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border }}
    >
      <Ionicons name={icon} size={14} color={theme.primary} />
      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{label}</Text>
    </View>
  );
}
