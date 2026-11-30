import React from 'react';
import { Platform, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/theme';
import { useCartTotals } from '../../src/hooks/useCartTotals';
import { formatMoney } from '../../src/core/money';
import { useAppStore } from '../../src/state/useAppStore';

function TabIcon({ name, focused, color }: { name: keyof typeof Ionicons.glyphMap; focused: boolean; color: string | import('react-native').ColorValue }) {
  return <Ionicons name={name} size={focused ? 25 : 23} color={String(color)} />;
}

export default function TabsLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const totals = useCartTotals();
  const currency = useAppStore((s) => s.business?.currency ?? 'LKR');
  const hasCart = totals.itemCount > 0;
  const isTablet = Platform.OS === 'web';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          height: isTablet ? 68 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 26 : 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.home'),
          tabBarIcon: ({ focused, color }) => <TabIcon name={focused ? 'home' : 'home-outline'} focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="bill"
        options={{
          title: t('nav.bill'),
          tabBarIcon: ({ focused, color }) => (
            <View>
              <TabIcon name={focused ? 'cart' : 'cart-outline'} focused={focused} color={color} />
              {hasCart ? (
                <View style={{
                  position: 'absolute', top: -4, right: -12, backgroundColor: theme.primary,
                  borderRadius: 9, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
                }}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{totals.itemCount}</Text>
                </View>
              ) : null}
            </View>
          ),
          tabBarLabel: hasCart ? formatMoney(totals.totalMinor, currency, { compact: true }) : t('nav.bill'),
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: t('nav.products'),
          tabBarIcon: ({ focused, color }) => <TabIcon name={focused ? 'pricetags' : 'pricetags-outline'} focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="customers"
        options={{
          title: t('nav.customers'),
          tabBarIcon: ({ focused, color }) => <TabIcon name={focused ? 'people' : 'people-outline'} focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('nav.more'),
          tabBarIcon: ({ focused, color }) => <TabIcon name={focused ? 'grid' : 'grid-outline'} focused={focused} color={color} />,
        }}
      />
    </Tabs>
  );
}
