/**
 * Settings — the shop's own profile, tax, receipt and language, all offline.
 */

import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'react-native';
import { getDatabase, resetDatabase } from '../src/db';
import { getBusiness, updateBusiness } from '../src/db/repositories';
import { CURRENCIES } from '../src/core/money';
import { useAppStore } from '../src/state/useAppStore';
import { isTranslated, LANGUAGES } from '../src/i18n';
import { Badge, Button, Card, Chip, Divider, ErrorBanner, Field, IconButton, Row, Screen, SectionTitle } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';

import { runAction } from '../src/lib/runAction';
export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const reloadBusiness = useAppStore((s) => s.reloadBusiness);
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const currency = business?.currency ?? 'LKR';

  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [tin, setTin] = useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [footer, setFooter] = useState('');
  const [prefix, setPrefix] = useState('');
  const [vatRate, setVatRate] = useState('18');
  const [vatInclusive, setVatInclusive] = useState(true);
  const [lowStock, setLowStock] = useState('5');
  const [currencyCode, setCurrencyCode] = useState(currency);
  const [receiptWidth, setReceiptWidth] = useState<'58' | '80' | 'a4'>('58');
  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = await getDatabase();
    const b = await getBusiness(db) ?? business;
    if (!b) return;
    setName(b.name);
    setLegalName(b.legalName ?? '');
    setAddress(b.address ?? '');
    setPhone(b.phone ?? '');
    setTin(b.tin ?? '');
    setVatNumber(b.vatNumber ?? '');
    setFooter(b.receiptFooter ?? '');
    setPrefix(b.billPrefix);
    setVatRate((b.defaultVatRateBp / 100).toString());
    setVatInclusive(b.vatMode === 'inclusive');
    setLowStock(String(b.lowStockDefault));
    setCurrencyCode(b.currency);
    setReceiptWidth(b.receiptWidth);
    setLogoUri(b.logoUri ?? null);
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!business) return;
    await runAction(async () => {
      const db = await getDatabase();
      await updateBusiness(db, business.id, {
      name: name.trim() || business.name,
      legalName: legalName.trim() || undefined,
      address: address.trim() || undefined,
      phone: phone.trim() || undefined,
      tin: tin.trim() || undefined,
      vatNumber: vatNumber.trim() || undefined,
      receiptFooter: footer.trim() || undefined,
      billPrefix: prefix.trim().toUpperCase() || 'AR',
      defaultVatRateBp: Math.round(Number(vatRate.replace(/[^\d.]/g, '') || '0') * 100),
      vatMode: vatInclusive ? 'inclusive' : 'exclusive',
      lowStockDefault: Math.max(0, Math.round(Number(lowStock) || 0)),
      currency: currencyCode,
      receiptWidth,
      logoUri: logoUri ?? undefined,
    });
      await reloadBusiness();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }, { setBusy, onError: setErr });
  };

  const pickLogo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] });
    if (!res.canceled && res.assets[0]?.uri) setLogoUri(res.assets[0].uri);
  };

  const resetAll = () => {
    const run = async () => {
      await resetDatabase();
      router.replace('/onboarding');
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(t('settings.resetConfirm'))) void run();
      return;
    }
    Alert.alert(t('settings.resetData'), t('settings.resetConfirm'), [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('action.reset'), style: 'destructive', onPress: () => void run() },
    ]);
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('settings.title')}</Text>
        {saved ? <Badge tone="success" icon="checkmark" label={t('settings.saved')} /> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + 90 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <SectionTitle title={t('settings.business')} icon="storefront-outline" />
        <Card style={{ gap: spacing.md }}>
          <Row gap={12}>
            <View style={{ width: 70, height: 70, borderRadius: 14, backgroundColor: theme.surfaceAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: theme.border }}>
              {logoUri ? <Image source={{ uri: logoUri }} style={{ width: '100%', height: '100%' }} /> : <Ionicons name="image-outline" size={24} color={theme.textMuted} />}
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textSoft }}>{t('settings.logo')}</Text>
              <Row gap={8}>
                <Button compact title={t('products.addImage')} variant="secondary" onPress={pickLogo} />
                {logoUri ? <Button compact title={t('products.removeImage')} variant="ghost" onPress={() => setLogoUri(null)} /> : null}
              </Row>
            </View>
          </Row>
          <Field label={t('settings.businessName')} value={name} onChangeText={setName} />
          <Field label={t('settings.legalName')} value={legalName} onChangeText={setLegalName} />
          <Field label={t('settings.address')} value={address} onChangeText={setAddress} multiline />
          <Row gap={10}>
            <Field label={t('settings.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={{ flex: 1 }} />
            <Field label={t('settings.tin')} value={tin} onChangeText={setTin} style={{ flex: 1 }} autoCapitalize="characters" />
          </Row>
          <Field label={t('settings.vatNumber')} value={vatNumber} onChangeText={setVatNumber} />
        </Card>

        <SectionTitle title={t('settings.billing')} icon="receipt-outline" />
        <Card style={{ gap: spacing.md }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textSoft }}>{t('settings.currency')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {Object.keys(CURRENCIES).slice(0, 18).map((code) => (
              <Chip key={code} label={`${CURRENCIES[code].symbol} ${code}`} selected={currencyCode === code} onPress={() => setCurrencyCode(code)} />
            ))}
          </View>
          <Row gap={10}>
            <Field label={t('settings.defaultVat')} value={vatRate} onChangeText={setVatRate} keyboardType="decimal-pad" style={{ flex: 1 }} />
            <Field label={t('settings.lowStock')} value={lowStock} onChangeText={setLowStock} keyboardType="number-pad" style={{ flex: 1 }} />
          </Row>
          <Row gap={8}>
            <Chip label={t('settings.vatMode')} selected={vatInclusive} onPress={() => setVatInclusive(true)} />
            <Chip label={t('products.vatAdded')} selected={!vatInclusive} onPress={() => setVatInclusive(false)} />
          </Row>
          <Field label={t('settings.billPrefix')} value={prefix} onChangeText={setPrefix} autoCapitalize="characters" hint={`${prefix || 'AR'}-0001`} />
        </Card>

        <SectionTitle title={t('settings.receipt')} icon="print-outline" />
        <Card style={{ gap: spacing.md }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textSoft }}>{t('settings.receiptWidth')}</Text>
          <Row gap={8}>
            {(['58', '80', 'a4'] as const).map((w) => (
              <Chip key={w} label={w === 'a4' ? 'A4' : `${w}mm`} selected={receiptWidth === w} onPress={() => setReceiptWidth(w)} />
            ))}
          </Row>
          <Field label={t('settings.receiptFooter')} value={footer} onChangeText={setFooter} placeholder={t('receipt.thankYou')} />
        </Card>

        <SectionTitle title={t('common.language')} icon="language-outline" />
        <Card style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {LANGUAGES.map((l) => (
              <Chip
                key={l.code}
                // An untranslated language says so in its own label, so nobody
                // switches expecting French and gets English.
                label={isTranslated(l.code) ? l.native : `${l.native} · ${t('common.englishOnly')}`}
                selected={language === l.code}
                onPress={() => void setLanguage(l.code)}
              />
            ))}
          </View>
        </Card>

        <SectionTitle title={t('settings.backup')} icon="cloud-outline" />
        <Card style={{ gap: spacing.md }}>
          <Button compact title={t('export.title')} variant="secondary" icon="save-outline" onPress={() => router.push('/backup')} />
          <Button compact title={t('more.activity')} variant="secondary" icon="time-outline" onPress={() => router.push('/activity')} />
        </Card>

        <SectionTitle title={t('settings.about')} icon="information-circle-outline" />
        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>Arro POS 1.0.0</Text>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>
            Offline-first point of sale. All data stays on this device.
          </Text>
          <Divider />
          <Button compact title={t('settings.resetData')} variant="danger" icon="warning-outline" onPress={resetAll} />
        </Card>
      </ScrollView>

      <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.md, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.surface }}>
        <Button title={t('action.save')} onPress={save} loading={busy} disabled={busy} icon="checkmark-circle-outline" />
      </View>
    </Screen>
  );
}
