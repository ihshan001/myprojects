/**
 * Staff permissions — what each person is allowed to do.
 *
 * These are checked in the app, not merely displayed. If a permission is
 * switched off here, the corresponding action is blocked; a matrix that nothing
 * enforces would be worse than no matrix at all.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  PERMISSIONS, listStaffPermissions, setStaffPermission, type Permission,
} from '../src/db/repositories/operations';
import { runAction } from '../src/lib/runAction';
import { Badge, Card, ErrorBanner, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function StaffPermissionsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { staffId, name } = useLocalSearchParams<{ staffId?: string; name?: string }>();

  const [grants, setGrants] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!staffId) return;
    const db = await getDatabase();
    setGrants(await listStaffPermissions(db, staffId));
  }, [staffId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const toggle = async (permission: Permission, value: boolean) => {
    if (!staffId) return;
    setGrants((g) => ({ ...g, [permission]: value }));
    await runAction(async () => {
      const db = await getDatabase();
      await setStaffPermission(db, staffId, permission, value);
    }, { setBusy, onError: setErr });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }} numberOfLines={1}>
          {name ?? t('staffPermissions.title')}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('staffPermissions.intro')}</Text>

        {!staffId ? (
          <Card><Text style={{ fontSize: 13, color: theme.textMuted }}>{t('staffPermissions.pickStaff')}</Text></Card>
        ) : (
          <Card style={{ gap: 2 }}>
            {PERMISSIONS.map((p) => (
              <Row key={p} style={{ justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ fontSize: 14, color: theme.text }}>{t(`staffPermissions.perm.${p}`)}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted }}>{t(`staffPermissions.desc.${p}`)}</Text>
                </View>
                <Switch
                  value={grants[p] ?? false}
                  onValueChange={(v) => void toggle(p, v)}
                  disabled={busy}
                  trackColor={{ true: theme.primary }}
                />
              </Row>
            ))}
          </Card>
        )}

        <Card style={{ gap: 6 }}>
          <Badge tone="info" label={t('staffPermissions.enforced')} />
          <Text style={{ fontSize: 11, lineHeight: 17, color: theme.textMuted }}>{t('staffPermissions.enforcedBody')}</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
