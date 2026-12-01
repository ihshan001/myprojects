/** More — a menu of every secondary surface. */

import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, Row, Screen } from '../../src/ui/components';
import { radius, spacing, useTheme } from '../../src/theme';
import { useAppStore } from '../../src/state/useAppStore';

const groups: { title: string; items: { key: string; icon: string; href: string }[] }[] = [
  {
    title: 'menu.salesTitle',
    items: [
      { key: 'dayBook', icon: 'book-outline', href: '/day-book' },
      { key: 'reports', icon: 'stats-chart-outline', href: '/reports' },
      { key: 'heldBills', icon: 'pause-circle-outline', href: '/held' },
      { key: 'expenses', icon: 'wallet-outline', href: '/expenses' },
      { key: 'customers', icon: 'people-outline', href: '/dues' },
    ],
  },
  {
    title: 'menu.stockTitle',
    items: [
      { key: 'products', icon: 'cube-outline', href: '/inventory' },
      { key: 'catalogue', icon: 'grid-outline', href: '/catalogue' },
      { key: 'categories', icon: 'pricetags-outline', href: '/categories' },
      { key: 'bulkEdit', icon: 'pricetag-outline', href: '/bulk-edit' },
      { key: 'purchases', icon: 'receipt-outline', href: '/purchases' },
      { key: 'suppliers', icon: 'business-outline', href: '/suppliers' },
      { key: 'stocktake', icon: 'clipboard-outline', href: '/stocktake' },
      { key: 'expiry', icon: 'hourglass-outline', href: '/expiry' },
      { key: 'wastage', icon: 'trash-outline', href: '/wastage' },
      { key: 'transfers', icon: 'swap-horizontal-outline', href: '/transfers' },
      { key: 'stockHistory', icon: 'time-outline', href: '/stock-history' },
      { key: 'purchaseReturnRow', icon: 'return-down-back-outline', href: '/purchase-return' },
      { key: 'purchaseLink', icon: 'send-outline', href: '/purchase-link' },
      { key: 'serials', icon: 'barcode-outline', href: '/serials' },
    ],
  },
  {
    title: 'menu.docsTitle',
    items: [
      { key: 'documents', icon: 'document-text-outline', href: '/documents' },
      { key: 'recurring', icon: 'repeat-outline', href: '/recurring' },
    ],
  },
  {
    title: 'menu.officeTitle',
    items: [
      { key: 'staff', icon: 'id-card-outline', href: '/staff' },
      { key: 'loyalty', icon: 'star-outline', href: '/loyalty' },
      { key: 'offers', icon: 'pricetag-outline', href: '/offers' },
      { key: 'tax', icon: 'document-attach-outline', href: '/tax' },
      { key: 'accounting', icon: 'calculator-outline', href: '/accounting' },
      { key: 'books', icon: 'library-outline', href: '/books' },
      { key: 'partyReports', icon: 'swap-horizontal-outline', href: '/party-reports' },
      { key: 'bankRec', icon: 'git-compare-outline', href: '/bank-rec' },
      { key: 'partyTransfer', icon: 'swap-horizontal-outline', href: '/party-transfer' },
      { key: 'closing', icon: 'lock-closed-outline', href: '/closing/today' },
      { key: 'closeYear', icon: 'calendar-number-outline', href: '/close-year' },
      { key: 'priceLists', icon: 'list-outline', href: '/price-lists' },
      { key: 'approvals', icon: 'checkmark-done-outline', href: '/approvals' },
      { key: 'services', icon: 'construct-outline', href: '/services' },
      { key: 'distributors', icon: 'people-circle-outline', href: '/distributors' },
      { key: 'notes', icon: 'create-outline', href: '/notes' },
      { key: 'notifications', icon: 'notifications-outline', href: '/notifications' },
      { key: 'activity', icon: 'time-outline', href: '/activity' },
    ],
  },
  {
    // Settings were buried among thirty operational links, which made the
    // screen usable only by someone who already knew where things were.
    title: 'menu.settingsTitle',
    items: [
      { key: 'settings', icon: 'settings-outline', href: '/settings' },
      { key: 'billingSettings', icon: 'options-outline', href: '/settings-billing' },
      { key: 'paymentSettings', icon: 'card-outline', href: '/settings-payments' },
      { key: 'places', icon: 'location-outline', href: '/settings-places' },
      { key: 'customFields', icon: 'list-outline', href: '/custom-fields' },
      { key: 'templates', icon: 'print-outline', href: '/templates' },
      { key: 'greetings', icon: 'chatbubble-ellipses-outline', href: '/greetings' },
      { key: 'shopLocation', icon: 'location-outline', href: '/shop-location' },
      { key: 'shops', icon: 'storefront-outline', href: '/shops' },
      { key: 'login', icon: 'finger-print-outline', href: '/login' },
      { key: 'lock', icon: 'lock-closed-outline', href: '/lock' },
    ],
  },
  {
    title: 'menu.hardwareTitle',
    items: [
      { key: 'hardware', icon: 'print-outline', href: '/hardware' },
      { key: 'blePrinter', icon: 'bluetooth-outline', href: '/printer' },
      { key: 'printerSetup', icon: 'print-outline', href: '/hardware-printer' },
      { key: 'scale', icon: 'barbell-outline', href: '/hardware-scale' },
      { key: 'scanner', icon: 'scan-outline', href: '/scanner-settings' },
      { key: 'scan', icon: 'scan-circle-outline', href: '/scan' },
      { key: 'labels', icon: 'pricetags-outline', href: '/labels' },
    ],
  },
  {
    title: 'menu.dataTitle',
    items: [
      { key: 'cashBank', icon: 'wallet-outline', href: '/cash-bank' },
      { key: 'import', icon: 'cloud-upload-outline', href: '/import' },
      { key: 'backup', icon: 'save-outline', href: '/backup' },
      { key: 'recycle', icon: 'trash-bin-outline', href: '/recycle-bin' },
      { key: 'diagnostics', icon: 'medkit-outline', href: '/diagnostics' },
      { key: 'help', icon: 'help-circle-outline', href: '/help' },
      { key: 'support', icon: 'lifebuoy-outline', href: '/support' },
      { key: 'cloud', icon: 'cloud-offline-outline', href: '/not-on-device?group=cloud' },
      { key: 'imports', icon: 'download-outline', href: '/not-on-device?group=imports' },
      { key: 'plans', icon: 'star-outline', href: '/not-on-device?group=commercial' },
      { key: 'soon', icon: 'hourglass-outline', href: '/not-on-device?group=soon' },
    ],
  },
];

export default function MoreScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const language = useAppStore((s) => s.language);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ paddingTop: insets.top + 10, paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
          <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text }}>{t('more.title')}</Text>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{business?.name} · {language.toUpperCase()}</Text>
        </View>

        {groups.map((group) => (
          <View key={group.title} style={{ paddingHorizontal: spacing.lg, gap: 8, marginBottom: 14 }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.6, marginTop: 4 }}>
              {t(group.title as never).toUpperCase()}
            </Text>
            {group.items.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => router.push(item.href as never)}
                style={({ pressed }) => ({
                  flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14,
                  borderRadius: radius.lg, borderWidth: 1, borderColor: theme.border,
                  backgroundColor: pressed ? theme.surfaceAlt : theme.surface,
                })}
              >
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={item.icon as never} size={19} color={theme.primary} />
                </View>
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: theme.text }}>{t(`more.${item.key}` as never)}</Text>
                <Ionicons name="chevron-forward" size={17} color={theme.textMuted} />
              </Pressable>
            ))}
          </View>
        ))}

        <Card style={{ margin: spacing.lg, gap: 6, backgroundColor: theme.surfaceAlt }}>
          <Row gap={8}>
            <Ionicons name="cloud-offline-outline" size={16} color={theme.textMuted} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('common.offline')}</Text>
          </Row>
          <Text style={{ fontSize: 11, color: theme.textMuted, lineHeight: 16 }}>
            Arro POS stores every bill on this device. Nothing leaves unless you share or back up.
          </Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
