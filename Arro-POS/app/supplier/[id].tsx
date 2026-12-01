/** Supplier form — create or edit. `id === 'new'` means create. */

import { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../../src/db';
import { deleteSupplier, getSupplier, paySupplier, saveSupplier } from '../../src/db/repositories/procurement';
import { useAppStore } from '../../src/state/useAppStore';
import { Button, Card, ErrorBanner, Field, IconButton, Row, Screen } from '../../src/ui/components';
 import { formatMoney, parseMoney } from '../../src/core/money';
import { radius, spacing, useTheme } from '../../src/theme';

import { runAction } from '../../src/lib/runAction';
export default function SupplierFormScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const business = useAppStore((s) => s.business);
  const isNew = !id || id === 'new';

  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [terms, setTerms] = useState('0');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // What the shop still owes this supplier, and the amount being settled now.
  const [balanceMinor, setBalanceMinor] = useState(0);
  const [payAmount, setPayAmount] = useState('');
  const [showPay, setShowPay] = useState(false);

  useEffect(() => {
    if (isNew || !business) return;
    void (async () => {
      const db = await getDatabase();
      const s = await getSupplier(db, id);
      if (!s) return;
      setName(s.name);
      setContactName(s.contactName ?? '');
      setPhone(s.phone ?? '');
      setEmail(s.email ?? '');
      setAddress(s.address ?? '');
      setTaxNumber(s.taxNumber ?? '');
      setTerms(String(s.paymentTerms ?? 0));
      setNotes(s.notes ?? '');
      setBalanceMinor(s.balanceMinor ?? 0);
    })();
  }, [id, isNew, business]);

  const remove = () => {
    Alert.alert(t('suppliers.removeTitle'), t('suppliers.removeBody', { name }), [
      { text: t('action.cancel'), style: 'cancel' },
      {
        text: t('action.delete'),
        style: 'destructive',
        onPress: () => void runAction(async () => {
          const db = await getDatabase();
          await deleteSupplier(db, id);
          router.replace('/suppliers');
        }, { setBusy, onError: setErr }),
      },
    ]);
  };

  const recordPayment = async () => {
    const minor = parseMoney(payAmount);
    if (minor <= 0) { setErr(t('suppliers.payAmountRequired')); return; }
    if (minor > balanceMinor) { setErr(t('suppliers.payTooMuch')); return; }
    await runAction(async () => {
      const db = await getDatabase();
      await paySupplier(db, {
        businessId: business!.id,
        supplierId: id,
        amountMinor: minor,
        method: 'cash',
      });
      setBalanceMinor((b) => b - minor);
      setPayAmount('');
      setShowPay(false);
    }, { setBusy, onError: setErr });
  };

  const save = async () => {
    if (!business) return;
    if (!name.trim()) {
      Alert.alert(t('error.title'), t('suppliers.nameRequired'));
      return;
    }
    await runAction(async () => {
      const db = await getDatabase();
      const saved = await saveSupplier(db, {
        id: isNew ? undefined : id,
        businessId: business.id,
        name: name.trim(),
        contactName: contactName.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        taxNumber: taxNumber.trim() || null,
        paymentTerms: Number(terms) || 0,
        notes: notes.trim() || null,
      });
      router.replace(`/supplier/${saved.id}`);
    }, {
      setBusy,
      onError: setErr,
    });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>
          {isNew ? t('suppliers.newSupplier') : t('suppliers.editSupplier')}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 12 }}>
          <Field label={t('common.name')} value={name} onChangeText={setName} autoFocus={isNew} placeholder="ABC Wholesale" />
          <Field label={t('suppliers.contactPerson')} value={contactName} onChangeText={setContactName} placeholder="Nimal" />
          <Field label={t('common.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="077 123 4567" />
          <Field label={t('common.email')} value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="orders@supplier.lk" />
        </Card>

        <Card style={{ gap: 12 }}>
          <Field label={t('common.address')} value={address} onChangeText={setAddress} multiline placeholder="No 12, Main Street" />
          <Field label={t('suppliers.taxNumber')} value={taxNumber} onChangeText={setTaxNumber} placeholder="VAT / TIN" />
          <Field label={t('suppliers.paymentTerms')} value={terms} onChangeText={setTerms} keyboardType="number-pad" hint={t('suppliers.paymentTermsHint')} />
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('common.notes')}</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder={t('suppliers.notesPlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={{ minHeight: 70, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 10, color: theme.text, backgroundColor: theme.surfaceAlt }}
          />
        </Card>

        <Button title={t('action.save')} onPress={save} loading={busy} disabled={busy} icon="checkmark-circle-outline" />
        {!isNew ? (
          <Button title={t('suppliers.remove')} variant="ghost" onPress={remove} disabled={busy} icon="trash-outline" />
        ) : null}
        {!isNew ? (
          <Row gap={8}>
            <Button compact title={t('suppliers.newOrder')} variant="secondary" icon="add-circle-outline" onPress={() => router.push(`/purchase/new?supplierId=${id}`)} style={{ flex: 1 }} />
          </Row>
        ) : null}

        {/* What the shop owes, and settling it. Without this a payable could be
            recorded but never cleared: paySupplier existed and nothing called it. */}
        {!isNew ? (
          <Card style={{ gap: 10 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('suppliers.payable')}</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: balanceMinor > 0 ? theme.danger : theme.text }}>
                {formatMoney(balanceMinor, business?.currency ?? 'LKR')}
              </Text>
            </Row>

            {balanceMinor <= 0 ? (
              <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('suppliers.payableClear')}</Text>
            ) : showPay ? (
              <>
                <Field
                  label={t('suppliers.payAmount')}
                  value={payAmount}
                  onChangeText={setPayAmount}
                  keyboardType="decimal-pad"
                  hint={t('suppliers.payHint')}
                />
                <Row gap={8}>
                  <View style={{ flex: 1 }}>
                    <Button compact title={t('suppliers.recordPayment')} onPress={() => void recordPayment()} disabled={busy} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button compact title={t('action.cancel')} variant="ghost" onPress={() => { setShowPay(false); setPayAmount(''); }} disabled={busy} />
                  </View>
                </Row>
              </>
            ) : (
              <Button compact title={t('suppliers.recordPayment')} variant="secondary" icon="cash-outline" onPress={() => setShowPay(true)} disabled={busy} />
            )}
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
