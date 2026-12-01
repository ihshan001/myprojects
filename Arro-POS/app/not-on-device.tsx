/**
 * One honest answer for every feature that cannot run on this device.
 *
 * Sync, marketplace imports, e-invoicing gateways, cloud backup and the paid
 * subscription all need either a server, OAuth credentials from the provider, or
 * a company account that does not exist yet. Rather than twenty screens each
 * pretending to be half-built, there is one screen that says exactly which
 * features are in that group and why. Nothing here fakes success.
 */

import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Card, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

interface RowSpec { key: string; icon: keyof typeof Ionicons.glyphMap; needs: string; insteadKey: string }

const GROUPS: Record<string, { titleKey: string; bodyKey: string; rows: RowSpec[] }> = {
  cloud: {
    titleKey: 'notOnDevice.cloudTitle',
    bodyKey: 'notOnDevice.cloudBody',
    rows: [
      { key: 'sync', icon: 'cloud-upload-outline', needs: 'notOnDevice.needs.server', insteadKey: 'notOnDevice.instead.backup' },
      { key: 'online', icon: 'globe-outline', needs: 'notOnDevice.needs.server', insteadKey: 'notOnDevice.instead.backup' },
      { key: 'storeConnect', icon: 'link-outline', needs: 'notOnDevice.needs.oauth', insteadKey: 'notOnDevice.instead.csv' },
      { key: 'caAccess', icon: 'briefcase-outline', needs: 'notOnDevice.needs.server', insteadKey: 'notOnDevice.instead.export' },
      { key: 'sendToCa', icon: 'paper-plane-outline', needs: 'notOnDevice.needs.server', insteadKey: 'notOnDevice.instead.export' },
    ],
  },
  imports: {
    titleKey: 'notOnDevice.importsTitle',
    bodyKey: 'notOnDevice.importsBody',
    rows: [
      { key: 'sheets', icon: 'grid-outline', needs: 'notOnDevice.needs.oauth', insteadKey: 'notOnDevice.instead.csv' },
      { key: 'amazon', icon: 'cube-outline', needs: 'notOnDevice.needs.oauth', insteadKey: 'notOnDevice.instead.csv' },
      { key: 'shopify', icon: 'cart-outline', needs: 'notOnDevice.needs.oauth', insteadKey: 'notOnDevice.instead.csv' },
      { key: 'woo', icon: 'storefront-outline', needs: 'notOnDevice.needs.oauth', insteadKey: 'notOnDevice.instead.csv' },
    ],
  },
  commercial: {
    titleKey: 'notOnDevice.commercialTitle',
    bodyKey: 'notOnDevice.commercialBody',
    rows: [
      { key: 'pro', icon: 'star-outline', needs: 'notOnDevice.needs.paid', insteadKey: 'notOnDevice.instead.free' },
      { key: 'subscription', icon: 'card-outline', needs: 'notOnDevice.needs.paid', insteadKey: 'notOnDevice.instead.free' },
      { key: 'addon', icon: 'extension-puzzle-outline', needs: 'notOnDevice.needs.paid', insteadKey: 'notOnDevice.instead.free' },
      { key: 'refer', icon: 'gift-outline', needs: 'notOnDevice.needs.paid', insteadKey: 'notOnDevice.instead.free' },
      { key: 'account', icon: 'person-circle-outline', needs: 'notOnDevice.needs.server', insteadKey: 'notOnDevice.instead.local' },
    ],
  },
  eInvoice: {
    titleKey: 'notOnDevice.eInvoiceTitle',
    bodyKey: 'notOnDevice.eInvoiceBody',
    rows: [
      { key: 'gstCheck', icon: 'shield-checkmark-outline', needs: 'notOnDevice.needs.tax', insteadKey: 'notOnDevice.instead.manual' },
      { key: 'gstApi', icon: 'cloud-outline', needs: 'notOnDevice.needs.tax', insteadKey: 'notOnDevice.instead.manual' },
      { key: 'gstr2b', icon: 'document-text-outline', needs: 'notOnDevice.needs.tax', insteadKey: 'notOnDevice.instead.manual' },
      { key: 'myInvois', icon: 'receipt-outline', needs: 'notOnDevice.needs.tax', insteadKey: 'notOnDevice.instead.manual' },
      { key: 'zatca', icon: 'business-outline', needs: 'notOnDevice.needs.tax', insteadKey: 'notOnDevice.instead.manual' },
      { key: 'eDocs', icon: 'mail-outline', needs: 'notOnDevice.needs.tax', insteadKey: 'notOnDevice.instead.manual' },
    ],
  },
  soon: {
    titleKey: 'notOnDevice.soonTitle',
    bodyKey: 'notOnDevice.soonBody',
    rows: [
      { key: 'sync', icon: 'cloud-offline-outline', needs: 'notOnDevice.needs.server', insteadKey: 'notOnDevice.instead.backup' },
      { key: 'shopify', icon: 'cart-outline', needs: 'notOnDevice.needs.oauth', insteadKey: 'notOnDevice.instead.csv' },
      { key: 'pro', icon: 'star-outline', needs: 'notOnDevice.needs.paid', insteadKey: 'notOnDevice.instead.free' },
      { key: 'myInvois', icon: 'receipt-outline', needs: 'notOnDevice.needs.tax', insteadKey: 'notOnDevice.instead.manual' },
    ],
  },
  link: {
    titleKey: 'notOnDevice.linkTitle',
    bodyKey: 'notOnDevice.linkBody',
    rows: [
      { key: 'join', icon: 'people-outline', needs: 'notOnDevice.needs.server', insteadKey: 'notOnDevice.instead.staff' },
      { key: 'authEmail', icon: 'at-outline', needs: 'notOnDevice.needs.server', insteadKey: 'notOnDevice.instead.pin' },
    ],
  },
};

export default function NotOnDeviceScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { group } = useLocalSearchParams<{ group?: string }>();
  const g = GROUPS[group ?? 'cloud'] ?? GROUPS.cloud;

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t(g.titleKey)}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }}>
        <Card style={{ gap: 8 }}>
          <Badge tone="warning" label={t('notOnDevice.badge')} />
          <Text style={{ fontSize: 13, lineHeight: 20, color: theme.textMuted }}>{t(g.bodyKey)}</Text>
        </Card>

        {g.rows.map((r) => (
          <Card key={r.key} style={{ gap: 6 }}>
            <Row gap={10} style={{ alignItems: 'center' }}>
              <Ionicons name={r.icon} size={20} color={theme.textMuted} />
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }}>{t(`notOnDevice.item.${r.key}`)}</Text>
            </Row>
            <Text style={{ fontSize: 12, color: theme.textMuted }}>{t(r.needs)}</Text>
            <Row gap={6} style={{ alignItems: 'flex-start' }}>
              <Ionicons name="arrow-forward" size={14} color={theme.success} style={{ marginTop: 3 }} />
              <Text style={{ fontSize: 12, lineHeight: 18, color: theme.success, flex: 1 }}>{t(r.insteadKey)}</Text>
            </Row>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
