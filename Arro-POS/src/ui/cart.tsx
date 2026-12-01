/**
 * cart.tsx — cart list, sticky cart bar, and the editable line sheet shared by
 * phone and tablet layouts. Line quantity supports decimals for kg / l items.
 */

import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../state/useAppStore';
import type { CartTotals } from '../core/cart';
import { formatMoney, parseMoney } from '../core/money';
import { Badge, Button, Divider, EmptyState, IconButton, Row, TextButton } from './components';
import { radius, spacing, useTheme } from '../theme';
import type { CartLine } from '../core/cart';
import type { Unit } from '../core/types';

function qtyLabel(qtyMilli: number, unit: Unit): string {
  const whole = qtyMilli % 1000 === 0;
  const v = whole ? String(qtyMilli / 1000) : (qtyMilli / 1000).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  return unit === 'pcs' ? v : `${v} ${unit}`;
}

export function qtyText(qtyMilli: number, unit: Unit): string {
  if (unit === 'pcs' || unit === 'box' || unit === 'pack' || unit === 'dozen' || unit === 'service') {
    return qtyLabel(qtyMilli, 'pcs');
  }
  return qtyLabel(qtyMilli, unit);
}

export function CartLineRow({ line, currency, onPress }: { line: CartLine; currency: string; onPress: () => void }) {
  const theme = useTheme();
  const amount = Math.round((line.unitPriceMinor * line.qtyMilli) / 1000) - line.discountMinor;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 14,
        backgroundColor: pressed ? theme.surfaceAlt : 'transparent',
      })}
    >
      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primary }}>{qtyText(line.qtyMilli, line.unit)}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: theme.text }} numberOfLines={1}>{line.name}</Text>
        <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={1}>
          {formatMoney(line.unitPriceMinor, currency)} × {qtyText(line.qtyMilli, line.unit)}
          {line.discountMinor > 0 ? `  ·  −${formatMoney(line.discountMinor, currency)}` : ''}
          {line.note ? `  ·  ${line.note}` : ''}
        </Text>
      </View>
      <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
        {formatMoney(amount, currency, { hideSymbol: true })}
      </Text>
      <Ionicons name="chevron-forward" size={15} color={theme.textMuted} />
    </Pressable>
  );
}

export function CartList({ editable = true }: { editable?: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const cart = useAppStore((s) => s.cart);
  const currency = useAppStore((s) => s.business?.currency ?? 'LKR');
  const [editing, setEditing] = useState<CartLine | null>(null);
  if (cart.lines.length === 0) {
    return <EmptyState icon="cart-outline" title={t('billing.emptyCart')} body={t('billing.emptyCartHint')} />;
  }
  return (
    <>
      <View>
        {cart.lines.map((line, idx) => (
          <View key={line.key}>
            {idx > 0 ? <View style={{ height: 1, backgroundColor: theme.border, marginLeft: 58 }} /> : null}
            <CartLineRow line={line} currency={currency} onPress={() => editable && setEditing(line)} />
          </View>
        ))}
      </View>
      <LineEditor line={editing} onClose={() => setEditing(null)} currency={currency} />
    </>
  );
}

function LineEditor({ line, onClose, currency }: { line: CartLine | null; onClose: () => void; currency: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const updateLine = useAppStore((s) => s.updateLine);
  const removeLine = useAppStore((s) => s.removeLine);
  const [qty, setQty] = useState('');
  const [price, setPrice] = useState('');
  const [discount, setDiscount] = useState('');
  const [note, setNote] = useState('');

  React.useEffect(() => {
    if (!line) return;
    setQty((line.qtyMilli / 1000).toString());
    setPrice((line.unitPriceMinor / 100).toString());
    setDiscount((line.discountMinor / 100).toString());
    setNote(line.note ?? '');
  }, [line]);

  if (!line) return null;
  const isLoose = line.unit !== 'pcs' && line.unit !== 'box' && line.unit !== 'pack' && line.unit !== 'dozen' && line.unit !== 'service';
  const qtyMilli = Math.max(0, Math.round(Number(qty.replace(/[^\d.]/g, '')) * 1000) || 0);

  const save = () => {
    updateLine(line.key, {
      qtyMilli: qtyMilli === 0 ? line.qtyMilli : qtyMilli,
      unitPriceMinor: Math.max(0, parseMoney(price)),
      discountMinor: Math.max(0, parseMoney(discount)),
      note: note.trim() || null,
    });
    onClose();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(10,16,26,0.45)', justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable onPress={(e) => e.stopPropagation()} style={{ backgroundColor: theme.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: theme.text, flex: 1 }} numberOfLines={1}>{line.name}</Text>
            <IconButton icon="close" onPress={onClose} />
          </Row>
          <Row gap={10}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>{t('billing.qtyPrompt')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <IconButton icon="remove-circle-outline" onPress={() => setQty(String(Math.max(0, Number(qty || 0) - (isLoose ? 0.25 : 1))))} tone="primary" />
                <TextInput
                  value={qty}
                  onChangeText={setQty}
                  keyboardType="decimal-pad"
                  style={{ flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', color: theme.text, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, paddingVertical: 8, backgroundColor: theme.surfaceAlt }}
                />
                <IconButton icon="add-circle-outline" onPress={() => setQty(String(Number(qty || 0) + (isLoose ? 0.25 : 1)))} tone="primary" />
              </View>
            </View>
          </Row>
          <Row gap={10}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>{t('common.price')}</Text>
              <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad" style={{ fontSize: 16, fontWeight: '700', color: theme.text, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 10, backgroundColor: theme.surfaceAlt }} />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>{t('billing.itemDiscount')}</Text>
              <TextInput value={discount} onChangeText={setDiscount} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.textMuted} style={{ fontSize: 16, fontWeight: '700', color: theme.text, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 10, backgroundColor: theme.surfaceAlt }} />
            </View>
          </Row>
          <TextInput value={note} onChangeText={setNote} placeholder={t('billing.lineNote')} placeholderTextColor={theme.textMuted} style={{ fontSize: 14, color: theme.text, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 10, backgroundColor: theme.surfaceAlt }} />
          <Row gap={10}>
            <Button title={t('action.delete')} variant="danger" icon="trash-outline" onPress={() => { removeLine(line.key); onClose(); }} style={{ flex: 1 }} />
            <Button title={t('action.save')} onPress={save} style={{ flex: 2 }} />
          </Row>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function CartBar({ onPress, totals, currency }: { onPress: () => void; totals: CartTotals; currency: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  if (totals.itemCount === 0) return null;
  return (
    <View style={{ position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: 84, zIndex: 20 }}>
      <Pressable
        onPress={onPress}
        style={{ backgroundColor: theme.primary, borderRadius: radius.lg, paddingVertical: 13, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}
      >
        <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{totals.itemCount}</Text>
        </View>
        <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800', flex: 1, fontVariant: ['tabular-nums'] }}>
          {formatMoney(totals.totalMinor, currency)}
        </Text>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>{t('action.charge')}</Text>
        <Ionicons name="arrow-forward" size={18} color="#fff" />
      </Pressable>
    </View>
  );
}

export function CartPanel({ onCharge, onCustomer, onSaveEstimate }: {
  onCharge: () => void;
  onCustomer: () => void;
  /** Optional: turning a bill into an estimate is only offered where the
      caller can create a document, which the standalone cart screen cannot. */
  onSaveEstimate?: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const cart = useAppStore((s) => s.cart);
  const currency = useAppStore((s) => s.business?.currency ?? 'LKR');
  const totals = useTotalSafe();
  const clearCart = useAppStore((s) => s.clearCart);
  const [showDiscount, setShowDiscount] = useState(false);
  const [discountInput, setDiscountInput] = useState('');
  const setBillDiscount = useAppStore((s) => s.setBillDiscount);
  const [showCharge, setShowCharge] = useState(false);
  const [chargeInput, setChargeInput] = useState('');
  const setCharge = useAppStore((s) => s.setCharge);

  return (
    <View style={{ flex: 1 }}>
      <Row style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md, justifyContent: 'space-between' }}>
        <Row gap={6}>
          <Ionicons name="cart" size={18} color={theme.text} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>{t('billing.cart')}</Text>
        </Row>
        <Row gap={2}>
          {cart.lines.length > 0 ? <IconButton icon="trash-outline" tone="danger" label={t('billing.clearCart')} onPress={clearCart} /> : null}
          <IconButton icon="person-add-outline" tone="primary" label={t('billing.addCustomer')} onPress={onCustomer} />
        </Row>
      </Row>
      {cart.customerName ? (
        <View style={{ marginHorizontal: spacing.lg, marginBottom: 6 }}>
          <Badge tone="info" icon="person" label={cart.customerName} />
        </View>
      ) : null}
      <Divider />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }}>
        <CartList />
      </ScrollView>
      <Divider />
      <View style={{ padding: spacing.lg, gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('common.subtotal')}</Text>
          <Text style={{ fontSize: 13, color: theme.textSoft, fontVariant: ['tabular-nums'] }}>{formatMoney(totals.subtotalMinor, currency)}</Text>
        </Row>
        {totals.discountMinor > 0 ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('common.discount')}</Text>
            <Text style={{ fontSize: 13, color: theme.danger, fontVariant: ['tabular-nums'] }}>−{formatMoney(totals.discountMinor, currency)}</Text>
          </Row>
        ) : null}
        {totals.chargeMinor > 0 ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('billing.charges')}</Text>
            <Text style={{ fontSize: 13, color: theme.textSoft, fontVariant: ['tabular-nums'] }}>{formatMoney(totals.chargeMinor, currency)}</Text>
          </Row>
        ) : null}
        {totals.vatMinor > 0 ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 13, color: theme.textMuted }}>{t('common.vat')}</Text>
            <Text style={{ fontSize: 13, color: theme.textSoft, fontVariant: ['tabular-nums'] }}>{formatMoney(totals.vatMinor, currency)}</Text>
          </Row>
        ) : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: theme.text }}>{t('common.total')}</Text>
          <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, fontVariant: ['tabular-nums'] }}>{formatMoney(totals.totalMinor, currency)}</Text>
        </Row>
        <Row gap={8}>
          <TextButton title={t('billing.discount')} icon="pricetag-outline" onPress={() => setShowDiscount((v) => !v)} />
          <TextButton title={t('billing.charges')} icon="add-circle-outline" onPress={() => setShowCharge((v) => !v)} />
        </Row>
        {showDiscount ? (
          <Row gap={8}>
            <TextInput value={discountInput} onChangeText={setDiscountInput} keyboardType="decimal-pad" placeholder={`${t('common.discount')} (${currency})`} placeholderTextColor={theme.textMuted} style={{ flex: 1, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 9, color: theme.text, backgroundColor: theme.surfaceAlt }} />
            <Button compact title={t('action.add')} onPress={() => { setBillDiscount(parseMoney(discountInput)); setDiscountInput(''); setShowDiscount(false); }} />
          </Row>
        ) : null}
        {showCharge ? (
          <Row gap={8}>
            <TextInput value={chargeInput} onChangeText={setChargeInput} keyboardType="decimal-pad" placeholder={t('billing.chargeName')} placeholderTextColor={theme.textMuted} style={{ flex: 1, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 9, color: theme.text, backgroundColor: theme.surfaceAlt }} />
            <Button compact title={t('action.add')} onPress={() => { setCharge(parseMoney(chargeInput)); setChargeInput(''); setShowCharge(false); }} />
          </Row>
        ) : null}
        <Button title={`${t('action.charge')} · ${formatMoney(totals.totalMinor, currency)}`} onPress={onCharge} disabled={totals.itemCount === 0} icon="card-outline" />
        {onSaveEstimate && totals.itemCount > 0 ? (
          <TextButton title={t('billing.saveAsEstimate')} onPress={onSaveEstimate} />
        ) : null}
      </View>
    </View>
  );
}

function useTotalSafe(): CartTotals {
  // Local import to avoid a circular dependency at module load.
  const cart = useAppStore((s) => s.cart);
  const { computeCart } = require('../core/cart') as typeof import('../core/cart');
  return React.useMemo(() => computeCart({
    lines: cart.lines, billDiscountMinor: cart.billDiscountMinor, chargeMinor: cart.chargeMinor,
  }), [cart]);
}
