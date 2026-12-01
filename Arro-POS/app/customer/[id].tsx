/**
 * Customer editor + statement. One screen for creating, editing and reviewing a
 * customer's ledger so shopkeepers never lose context.
 */

import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../../src/db';
import { customerStatement, deleteCustomer, getCustomer, saveCustomer } from '../../src/db/repositories';
import { formatMoney, parseMoney } from '../../src/core/money';
import { useAppStore } from '../../src/state/useAppStore';
import { Badge, Button, Card, Field, IconButton, Row, Screen, SectionTitle } from '../../src/ui/components';
import { spacing, useTheme } from '../../src/theme';
import { formatDate, whatsappNumber } from '../../src/lib/format';

import { runAction } from '../../src/lib/runAction';
type Statement = Awaited<ReturnType<typeof customerStatement>>;

export default function CustomerScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const currency = business?.currency ?? 'LKR';
  const isNew = id === 'new';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [creditLimit, setCreditLimit] = useState('0');
  const [balanceMinor, setBalanceMinor] = useState(0);
  const [statement, setStatement] = useState<Statement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (isNew || !id) return;
    const db = await getDatabase();
    const c = await getCustomer(db, id);
    if (!c) return;
    setName(c.name);
    setPhone(c.phone ?? '');
    setEmail(c.email ?? '');
    setAddress(c.address ?? '');
    setNotes(c.notes ?? '');
    setCreditLimit((c.creditLimitMinor / 100).toString());
    setBalanceMinor(c.balanceMinor);
    setStatement(await customerStatement(db, id));
  }, [id, isNew]);

  useEffect(() => { void load(); }, [load]);

  const remove = () => {
    Alert.alert(t('customers.removeTitle'), t('customers.removeBody', { name: name || t('common.customer') }), [
      { text: t('action.cancel'), style: 'cancel' },
      {
        text: t('action.delete'),
        style: 'destructive',
        onPress: () => void runAction(async () => {
          const db = await getDatabase();
          await deleteCustomer(db, id);
          router.replace('/dues');
        }, { setBusy, onError: setError }),
      },
    ]);
  };

  const save = async () => {
    if (!business) return;
    if (!name.trim()) { setError(t('common.name')); return; }
    setBusy(true);
    setError(null);
    try {
      const db = await getDatabase();
      const saved = await saveCustomer(db, {
        id: isNew ? undefined : id,
        businessId: business.id,
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
        creditLimitMinor: parseMoney(creditLimit),
      });
      setBusy(false);
      if (isNew) router.replace(`/customer/${saved.id}`);
      else router.back();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }} numberOfLines={1}>
          {isNew ? t('customers.new') : t('customers.statement')}
        </Text>
        {phone ? <IconButton icon="logo-whatsapp" tone="primary" onPress={() => void Linking.openURL(`https://wa.me/${whatsappNumber(phone)}`)} /> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + 90 }} keyboardShouldPersistTaps="handled">
        {!isNew ? (
          <Card style={{ backgroundColor: balanceMinor > 0 ? theme.warningSoft : theme.successSoft, borderColor: balanceMinor > 0 ? theme.warning : theme.success }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{t('customers.balance')}</Text>
            <Text style={{ fontSize: 30, fontWeight: '900', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(balanceMinor, currency)}</Text>
          </Card>
        ) : null}
        <Card style={{ gap: spacing.md }}>
          <Field label={t('common.name')} value={name} onChangeText={setName} autoFocus={isNew} />
          <Field label={t('common.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0771234567" />
          <Field label={t('common.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <Field label={t('common.address')} value={address} onChangeText={setAddress} multiline />
          <Field label={t('customers.creditLimit')} value={creditLimit} onChangeText={setCreditLimit} keyboardType="decimal-pad" />
          <Field label={t('common.notes')} value={notes} onChangeText={setNotes} multiline />
        </Card>

        {statement ? (
          <>
            <SectionTitle title={t('customers.statement')} icon="document-text-outline" />
            <Card style={{ gap: 4 }}>
              {statement.sales.length === 0 && statement.payments.length === 0 ? <Text style={{ color: theme.textMuted, fontSize: 13 }}>{t('common.empty')}</Text> : null}
              {statement.sales.map((s) => (
                <Row key={s.id} style={{ justifyContent: 'space-between' }} gap={8}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }}>{s.number}</Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted }}>{formatDate(s.createdAt)}</Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(s.totalMinor, currency)}</Text>
                  {s.dueMinor > 0 ? <Badge tone="warning" label={formatMoney(s.dueMinor, currency, { compact: true })} /> : <Badge tone="success" label={t('sales.statusPaid')} />}
                </Row>
              ))}
              {statement.payments.map((p) => (
                <Row key={p.id} style={{ justifyContent: 'space-between' }} gap={8}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: theme.success }}>{t('customers.recordPayment')}</Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted }}>{formatDate(p.createdAt)} · {p.method}</Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.success, fontVariant: ['tabular-nums'] }}>−{formatMoney(p.amountMinor, currency)}</Text>
                </Row>
              ))}
            </Card>
          </>
        ) : null}

        {error ? <Text style={{ color: theme.danger, fontSize: 13 }}>{error}</Text> : null}
      </ScrollView>

      <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.md, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.surface }}>
        <Button title={t('action.save')} onPress={save} loading={busy} disabled={busy} icon="checkmark-circle-outline" />
        {!isNew ? (
          <Button title={t('customers.remove')} variant="ghost" onPress={remove} disabled={busy} icon="trash-outline" />
        ) : null}
      </View>
    </Screen>
  );
}
