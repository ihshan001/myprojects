/**
 * onboarding — language → shop name → VAT. Under a minute, no account.
 */

import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../src/db';
import { createBusiness } from '../src/db/repositories';
import { CURRENCIES, DEFAULT_CURRENCY } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { LANGUAGES } from '../src/i18n';
import { Button, Card, Field, Row, Screen } from '../src/ui/components';
import { radius, spacing, useTheme } from '../src/theme';
import { seedSampleShop, seedStarterLibrary } from '../src/db/seed';

type Step = 'language' | 'shop' | 'tax';

export default function Onboarding() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const setLanguage = useAppStore((s) => s.setLanguage);
  const reloadBusiness = useAppStore((s) => s.reloadBusiness);
  const reloadCatalog = useAppStore((s) => s.reloadCatalog);
  const reloadCategories = useAppStore((s) => s.reloadCategories);
  const [step, setStep] = useState<Step>('language');
  const [language, setLanguageLocal] = useState(useAppStore.getState().language || 'en');
  const [shopName, setShopName] = useState('');
  const [vat, setVat] = useState(true);
  const [vatRate, setVatRate] = useState('18');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currency = DEFAULT_CURRENCY;

  const chooseLanguage = async (code: string) => {
    setLanguageLocal(code);
    await setLanguage(code);
    setStep('shop');
  };

  const finish = async (sample: boolean) => {
    if (!shopName.trim()) {
      setError(t('onboarding.shopName'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const db = await getDatabase();
      const rate = vat ? Math.round(Number(vatRate.replace(/[^\d.]/g, '') || '18') * 100) : 0;
      await createBusiness(db, {
        name: shopName.trim(),
        currency,
        defaultVatRateBp: rate,
        vatMode: 'inclusive',
        language,
        billPrefix: 'AR',
        receiptWidth: '58',
        lowStockDefault: 5,
      });
      if (sample) {
        await seedSampleShop(db);
      } else {
        await seedStarterLibrary(db);
      }
      await reloadBusiness();
      await reloadCategories();
      await reloadCatalog();
      router.replace('/(tabs)');
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const languageLabel = useMemo(() => LANGUAGES.find((l) => l.code === language)?.native ?? 'English', [language]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', paddingTop: 32, gap: 6 }}>
          <View style={[styles.brandMark, { backgroundColor: theme.primary }]}>
            <Text style={{ color: '#fff', fontSize: 26, fontWeight: '900' }}>A</Text>
          </View>
          <Text style={{ fontSize: 26, fontWeight: '900', color: theme.text, marginTop: 10 }}>{t('onboarding.welcome')}</Text>
          <Text style={{ fontSize: 14, color: theme.textMuted, textAlign: 'center', maxWidth: 360, lineHeight: 20 }}>
            {t('onboarding.subtitle')}
          </Text>
        </View>

        {step === 'language' ? (
          <Card style={{ gap: spacing.md }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>{t('onboarding.language')}</Text>
            <View style={{ gap: 8 }}>
              {LANGUAGES.map((l) => (
                <Pressable
                  key={l.code}
                  onPress={() => chooseLanguage(l.code)}
                  style={{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                    paddingVertical: 14, paddingHorizontal: 16, borderRadius: radius.md,
                    backgroundColor: l.code === language ? theme.primarySoft : theme.surfaceAlt,
                    borderWidth: 1, borderColor: l.code === language ? theme.primary : theme.border,
                  }}
                >
                  <Text style={{ fontSize: 16, fontWeight: '600', color: theme.text }}>{l.native}</Text>
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>{l.label}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        ) : null}

        {step === 'shop' ? (
          <Card style={{ gap: spacing.md }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>{t('onboarding.shopName')}</Text>
            <Field
              label={t('settings.businessName')}
              placeholder={t('onboarding.shopNamePlaceholder')}
              value={shopName}
              onChangeText={setShopName}
              autoFocus
              returnKeyType="next"
              error={error ?? undefined}
            />
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('onboarding.currency')}</Text>
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>
                {CURRENCIES[currency].symbol} · {CURRENCIES[currency].name}
              </Text>
            </Row>
            <Row gap={10}>
              <Button title={t('action.back')} variant="secondary" onPress={() => setStep('language')} style={{ flex: 1 }} />
              <Button
                title={t('action.next')}
                onPress={() => {
                  if (!shopName.trim()) { setError(t('onboarding.shopName')); return; }
                  setError(null);
                  setStep('tax');
                }}
                style={{ flex: 2 }}
              />
            </Row>
            <Text style={{ fontSize: 12, color: theme.textMuted, textAlign: 'center' }}>{languageLabel}</Text>
          </Card>
        ) : null}

        {step === 'tax' ? (
          <Card style={{ gap: spacing.md }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>{t('onboarding.vat')}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => setVat(true)}
                style={{
                  flex: 1, padding: 14, borderRadius: radius.md, borderWidth: 1,
                  borderColor: vat ? theme.primary : theme.border,
                  backgroundColor: vat ? theme.primarySoft : theme.surfaceAlt, gap: 6,
                }}
              >
                <Ionicons name="receipt-outline" size={20} color={vat ? theme.primary : theme.textMuted} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{t('onboarding.vatYes')}</Text>
              </Pressable>
              <Pressable
                onPress={() => setVat(false)}
                style={{
                  flex: 1, padding: 14, borderRadius: radius.md, borderWidth: 1,
                  borderColor: !vat ? theme.primary : theme.border,
                  backgroundColor: !vat ? theme.primarySoft : theme.surfaceAlt, gap: 6,
                }}
              >
                <Ionicons name="cash-outline" size={20} color={!vat ? theme.primary : theme.textMuted} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{t('onboarding.vatNo')}</Text>
              </Pressable>
            </View>
            {vat ? (
              <Field
                label={t('settings.defaultVat')}
                value={vatRate}
                onChangeText={setVatRate}
                keyboardType="decimal-pad"
                hint={t('onboarding.vatHint')}
              />
            ) : null}
            {error ? <Text style={{ color: theme.danger, fontSize: 13 }}>{error}</Text> : null}
            <Button title={t('onboarding.start')} onPress={() => finish(false)} loading={busy} disabled={busy} />
            <Button title={t('onboarding.sample')} variant="secondary" onPress={() => finish(true)} loading={busy} disabled={busy} />
            <Text style={{ fontSize: 12, color: theme.textMuted, textAlign: 'center' }}>{t('onboarding.sampleHint')}</Text>
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandMark: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
