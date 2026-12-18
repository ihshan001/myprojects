/** Full-screen cart (phone layout) — charging moves to the payment sheet. */

import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CartPanel } from '../src/ui/cart';
import { IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

export default function CartScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  return (
    <Screen>
      <Row style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text }}>{t('billing.cart')}</Text>
        <IconButton icon="close" onPress={() => router.back()} />
      </Row>
      <View style={{ flex: 1 }}>
        <CartPanel onCharge={() => router.push('/payment')} onCustomer={() => router.push('/customer-picker')} />
      </View>
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}
