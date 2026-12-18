/**
 * receipt.ts — one receipt model rendered to 58mm / 80mm / A4 HTML.
 *
 * The same HTML backs expo-print (PDF + thermal) and the on-screen preview, so
 * what the shopkeeper sees is exactly what prints. Fully offline.
 */

import { formatMoney, formatMinor, formatRate } from './money';
import type { Business, Sale } from './types';

export type ReceiptWidth = '58' | '80' | 'a4';

export interface ReceiptLabels {
  bill: string;
  date: string;
  cashier: string;
  customer: string;
  item: string;
  qty: string;
  rate: string;
  amount: string;
  subtotal: string;
  discount: string;
  vat: string;
  total: string;
  paid: string;
  due: string;
  change: string;
  thankYou: string;
  tin: string;
  vatNo: string;
  phone: string;
  invoice: string;
  estimate: string;
  walkIn: string;
  credit: string;
}

export interface ReceiptInput {
  business: Business;
  sale: Sale;
  labels: ReceiptLabels;
  width: ReceiptWidth;
  variant?: 'invoice' | 'receipt';
  cashier?: string;
}

const esc = (s: string) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function qtyLabel(qtyMilli: number, unit: string): string {
  const whole = qtyMilli % 1000 === 0;
  const value = whole ? String(qtyMilli / 1000) : (qtyMilli / 1000).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  return `${value} ${unit}`.trim();
}

/**
 * Thermal layout uses monospaced columns and a dashed rule; A4 uses a proper
 * invoice grid with the business identity block and payment summary.
 */
export function renderReceiptHtml(input: ReceiptInput): string {
  const { business, sale, labels } = input;
  const width = input.width;
  const currency = business.currency;
  const money = (m: number) => formatMoney(m, currency);
  const isThermal = width !== 'a4';
  const paidTotal = (sale.payments ?? []).reduce((s, p) => s + p.amountMinor, 0);
  const tendered = (sale.payments ?? []).reduce((s, p) => s + (p.tenderedMinor ?? 0), 0);
  const change = Math.max(0, tendered - paidTotal);
  const items = sale.items ?? [];
  const vatLinesMap = new Map<string, { rate: number; taxable: number; tax: number }>();
  for (const it of items) {
    if (!it.vatRateBp) continue;
    const key = `${it.vatRateBp}`;
    const prev = vatLinesMap.get(key) ?? { rate: it.vatRateBp, taxable: 0, tax: 0 };
    // Recompute for display from the stored line total.
    const tax = it.vatMode === 'inclusive'
      ? it.lineTotalMinor - Math.round((it.lineTotalMinor * 10000) / (10000 + it.vatRateBp))
      : it.vatMinor;
    prev.taxable += it.lineTotalMinor - (it.vatMode === 'inclusive' ? tax : 0);
    prev.tax += tax;
    vatLinesMap.set(key, prev);
  }
  const vatLines = [...vatLinesMap.values()].sort((a, b) => a.rate - b.rate);

  const header = isThermal
    ? `
      <div class="c">
        ${business.logoUri ? `<img class="logo" src="${esc(business.logoUri)}" alt="" />` : ''}
        <div class="shop-name">${esc(business.name)}</div>
        ${business.address ? `<p class="m">${esc(business.address).replace(/\n/g, '<br/>')}</p>` : ''}
        ${business.phone ? `<p class="m">${esc(labels.phone)}: ${esc(business.phone)}</p>` : ''}
        ${business.vatNumber ? `<p class="m">${esc(labels.vatNo)}: ${esc(business.vatNumber)}</p>` : ''}
        ${business.tin ? `<p class="m">${esc(labels.tin)}: ${esc(business.tin)}</p>` : ''}
      </div>
      <div class="line"></div>
      <div class="row">
        <span>${esc(labels.bill)}: ${esc(sale.number)}</span>
        <span class="r">${esc(sale.createdAt.slice(0, 10))}</span>
      </div>
      <div class="row m">
        <span>${esc(labels.cashier)}: ${esc(sale.staffName ?? input.cashier ?? '—')}</span>
        <span class="r">${esc(sale.createdAt.slice(11, 16))}</span>
      </div>
      <div class="row m">
        <span>${esc(labels.customer)}: ${esc(sale.customerName ?? labels.walkIn)}</span>
      </div>
      <div class="line"></div>`
    : `
      <div class="a4-head">
        <div class="a4-shop">
          ${business.logoUri ? `<img class="logo-lg" src="${esc(business.logoUri)}" alt="" />` : ''}
          <div>
            <h1>${esc(business.name)}</h1>
            ${business.address ? `<p class="m">${esc(business.address).replace(/\n/g, '<br/>')}</p>` : ''}
            ${business.phone ? `<p class="m">${esc(labels.phone)}: ${esc(business.phone)}</p>` : ''}
            ${business.vatNumber ? `<p class="m">${esc(labels.vatNo)}: ${esc(business.vatNumber)}</p>` : ''}
            ${business.tin ? `<p class="m">${esc(labels.tin)}: ${esc(business.tin)}</p>` : ''}
          </div>
        </div>
        <div class="a4-doc">
          <h2>${esc(input.variant === 'invoice' ? labels.invoice : labels.bill)}</h2>
          <p><strong>${esc(sale.number)}</strong></p>
          <p class="m">${esc(labels.date)}: ${esc(sale.createdAt.slice(0, 10))}</p>
          <p class="m">${esc(labels.customer)}: ${esc(sale.customerName ?? labels.walkIn)}</p>
        </div>
      </div>`;

  const itemRows = isThermal
    ? items.map((it) => `
        <div class="item">
          <div class="item-name">${esc(it.nameSnapshot)}</div>
          <div class="row">
            <span class="m">${qtyLabel(it.qtyMilli, it.unit)} × ${formatMinor(it.unitPriceMinor, 2).replace(/,/g, '')}</span>
            <span class="r">${formatMinor(it.lineTotalMinor, 2).replace(/,/g, '')}</span>
          </div>
          ${it.discountMinor > 0 ? `<div class="row m"><span>&nbsp;&nbsp;disc</span><span class="r">−${formatMinor(it.discountMinor, 2).replace(/,/g, '')}</span></div>` : ''}
        </div>`).join('')
    : items.map((it) => `
        <tr>
          <td>${esc(it.nameSnapshot)}</td>
          <td class="r">${esc(qtyLabel(it.qtyMilli, it.unit))}</td>
          <td class="r">${formatMinor(it.unitPriceMinor, 2)}</td>
          <td class="r">${formatMinor(it.discountMinor, 2)}</td>
          <td class="r">${formatMinor(it.lineTotalMinor - it.discountMinor, 2)}</td>
        </tr>`).join('');

  const totalsThermal = `
    <div class="line"></div>
    <div class="row"><span>${esc(labels.subtotal)}</span><span class="r">${formatMinor(sale.subtotalMinor, 2).replace(/,/g, '')}</span></div>
    ${sale.discountMinor > 0 ? `<div class="row"><span>${esc(labels.discount)}</span><span class="r">−${formatMinor(sale.discountMinor, 2).replace(/,/g, '')}</span></div>` : ''}
    ${sale.chargeMinor > 0 ? `<div class="row"><span>${esc(labels.subtotal)} +</span><span class="r">${formatMinor(sale.chargeMinor, 2).replace(/,/g, '')}</span></div>` : ''}
    ${vatLines.map((v) => `<div class="row m"><span>${esc(labels.vat)} ${formatRate(v.rate)}% (${formatMinor(v.taxable, 2).replace(/,/g, '')})</span><span class="r">${formatMinor(v.tax, 2).replace(/,/g, '')}</span></div>`).join('')}
    <div class="row total"><span>${esc(labels.total)}</span><span class="r">${formatMinor(sale.totalMinor, 2).replace(/,/g, '')}</span></div>
    ${paidTotal > 0 ? `<div class="row"><span>${esc(labels.paid)} (${esc((sale.payments ?? []).map((p) => p.method).join(', '))})</span><span class="r">${formatMinor(paidTotal, 2).replace(/,/g, '')}</span></div>` : ''}
    ${sale.dueMinor > 0 ? `<div class="row bold"><span>${esc(labels.due)}</span><span class="r">${formatMinor(sale.dueMinor, 2).replace(/,/g, '')}</span></div>` : ''}
    ${change > 0 ? `<div class="row"><span>${esc(labels.change)}</span><span class="r">${formatMinor(change, 2).replace(/,/g, '')}</span></div>` : ''}
    <div class="line"></div>
    <p class="c m foot">${esc(business.receiptFooter || labels.thankYou)}</p>
    <p class="c tiny">${esc(business.name)} · ${esc(labels.bill)} ${esc(sale.number)}</p>`;

  const totalsA4 = `
    <div class="a4-totals">
      <table class="sum">
        <tr><td>${esc(labels.subtotal)}</td><td class="r">${formatMinor(sale.subtotalMinor, 2)}</td></tr>
        ${sale.discountMinor > 0 ? `<tr><td>${esc(labels.discount)}</td><td class="r">−${formatMinor(sale.discountMinor, 2)}</td></tr>` : ''}
        ${sale.chargeMinor > 0 ? `<tr><td>${esc(labels.subtotal)} +</td><td class="r">${formatMinor(sale.chargeMinor, 2)}</td></tr>` : ''}
        ${vatLines.map((v) => `<tr><td>${esc(labels.vat)} ${formatRate(v.rate)}% (${formatMinor(v.taxable, 2)})</td><td class="r">${formatMinor(v.tax, 2)}</td></tr>`).join('')}
        <tr class="grand"><td>${esc(labels.total)}</td><td class="r">${money(sale.totalMinor)}</td></tr>
        ${paidTotal > 0 ? `<tr><td>${esc(labels.paid)}</td><td class="r">${formatMinor(paidTotal, 2)}</td></tr>` : ''}
        ${sale.dueMinor > 0 ? `<tr class="due"><td>${esc(labels.due)}</td><td class="r">${money(sale.dueMinor)}</td></tr>` : ''}
      </table>
    </div>
    <div class="a4-foot">
      <p class="m">${esc(business.receiptFooter || labels.thankYou)}</p>
      <p class="m">${esc(sale.number)} · ${esc(labels.cashier)} ${esc(sale.staffName ?? input.cashier ?? '—')}</p>
    </div>`;

  const css = isThermal
    ? `
      @page { size: ${width}mm auto; margin: 3mm 3mm 4mm; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: #fff; color: #111; }
      body { font-family: 'Helvetica Neue', Helvetica, Arial, 'Noto Sans Sinhala', 'Noto Sans Tamil', sans-serif;
             font-size: ${width === '58' ? '10.5px' : '12px'}; line-height: 1.32; width: ${width === '58' ? '52mm' : '74mm'}; }
      .c { text-align: center; } .r { text-align: right; } .m { color: #444; } .bold { font-weight: 700; }
      .shop-name { font-size: ${width === '58' ? '15px' : '17px'}; font-weight: 800; letter-spacing: .2px; }
      .logo { max-height: 14mm; max-width: 40mm; margin-bottom: 1mm; }
      p { margin: 1px 0; } h1, h2 { margin: 0; }
      .line { border-top: 1px dashed #999; margin: 4px 0; }
      .row { display: flex; justify-content: space-between; gap: 8px; }
      .item { margin: 2px 0 3px; }
      .item-name { font-weight: 600; overflow-wrap: anywhere; }
      .total { font-size: ${width === '58' ? '13px' : '15px'}; font-weight: 800; margin-top: 2px; }
      .foot { margin-top: 2mm; } .tiny { font-size: 9px; color: #777; }
      table { width: 100%; border-collapse: collapse; } td { padding: 1px 0; }
    `
    : `
      @page { size: A4; margin: 16mm 14mm; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: #fff; color: #111; }
      body { font-family: 'Helvetica Neue', Helvetica, Arial, 'Noto Sans Sinhala', 'Noto Sans Tamil', sans-serif; font-size: 12px; }
      .a4-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 3px solid #14213D; padding-bottom: 12px; }
      .a4-shop { display: flex; gap: 14px; align-items: flex-start; }
      .logo-lg { max-height: 22mm; max-width: 34mm; }
      h1 { font-size: 22px; margin: 0 0 4px; } h2 { font-size: 18px; margin: 0; letter-spacing: 1px; text-transform: uppercase; }
      .m { color: #555; margin: 1px 0; }
      .a4-doc { text-align: right; }
      table.items { width: 100%; border-collapse: collapse; margin-top: 18px; }
      table.items th { background: #F2EFE8; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .6px; padding: 8px; border-bottom: 1px solid #CFC9BD; }
      table.items td { padding: 8px; border-bottom: 1px solid #E7E4DC; }
      .r { text-align: right; }
      .a4-totals { display: flex; justify-content: flex-end; margin-top: 14px; }
      table.sum { width: 72mm; border-collapse: collapse; }
      table.sum td { padding: 4px 8px; }
      table.sum tr.grand td { font-size: 15px; font-weight: 800; border-top: 2px solid #14213D; }
      table.sum tr.due td { color: #C63C3C; font-weight: 700; }
      .a4-foot { margin-top: 28px; border-top: 1px solid #E7E4DC; padding-top: 10px; }
    `;

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><style>${css}</style></head><body>
    ${header}
    ${isThermal
      ? `${itemRows}${totalsThermal}`
      : `<table class="items"><thead><tr><th>${esc(labels.item)}</th><th class="r">${esc(labels.qty)}</th><th class="r">${esc(labels.rate)}</th><th class="r">${esc(labels.discount)}</th><th class="r">${esc(labels.amount)}</th></tr></thead><tbody>${itemRows}</tbody></table>${totalsA4}`}
  </body></html>`;
}

/** Plain-text version for WhatsApp messages. */
export function renderReceiptText(input: ReceiptInput): string {
  const { business, sale, labels } = input;
  const money = (m: number) => formatMoney(m, business.currency);
  const lines = [
    `*${business.name}*`,
    business.phone ? `${labels.phone}: ${business.phone}` : '',
    '',
    `${labels.bill}: ${sale.number}`,
    `${labels.date}: ${sale.createdAt.slice(0, 10)}`,
    sale.customerName ? `${labels.customer}: ${sale.customerName}` : '',
    '──────────────',
    ...(sale.items ?? []).map((it) => `${it.nameSnapshot}\n  ${qtyLabel(it.qtyMilli, it.unit)} × ${money(it.unitPriceMinor)} = ${money(it.lineTotalMinor)}`),
    '──────────────',
    `${labels.subtotal}: ${money(sale.subtotalMinor)}`,
    sale.discountMinor > 0 ? `${labels.discount}: −${money(sale.discountMinor)}` : '',
    sale.vatMinor > 0 ? `${labels.vat}: ${money(sale.vatMinor)}` : '',
    `*${labels.total}: ${money(sale.totalMinor)}*`,
    sale.dueMinor > 0 ? `${labels.due}: ${money(sale.dueMinor)}` : '',
    '',
    business.receiptFooter || labels.thankYou,
  ];
  return lines.filter((l) => l !== '').join('\n');
}
