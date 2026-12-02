import { test } from 'node:test';
import assert from 'node:assert/strict';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { BinaryBitmap, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } from '@zxing/library';
import { addProduct, createDemo } from './domain.ts';
import { canEncodeCode128, generateInternalCode } from './productCodes.ts';

function decode(width: number, height: number, black: (x: number, y: number) => boolean): string {
  const pixels = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels[y * width + x] = black(x, y) ? 0 : 255;
  return new MultiFormatReader().decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, height)))).getText();
}
test('generated internal codes check collisions without pretending to be GS1 codes', () => {
  const first = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const second = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const code = generateInternalCode(createDemo(false), () => first);
  assert.equal(code, 'UP-AAAAAAAAAAAA4AAA8AAAAAAAAAAAAAAA');
  const store = addProduct(createDemo(false), { name: 'Item', category: 'General', price: 100, cost: 0, stock: 1, color: 'peach', icon: 'package', barcode: code });
  let i = 0;
  assert.equal(generateInternalCode(store, () => i++ ? second : first), 'UP-BBBBBBBBBBBB4BBB8BBBBBBBBBBBBBBB');
  assert.throws(() => generateInternalCode(store, () => first), /unique/);
  assert.throws(() => generateInternalCode(store, () => 'bad'), /secure/);
  assert.equal(canEncodeCode128('UP-ABC123'), true);
  assert.equal(canEncodeCode128('තේ'), false);
});
test('generated QR and Code 128 encode the same exact lookup value', () => {
  const value = 'UP-0123456789ABCDEF0123456789ABCDEF';
  const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
  const scale = 5, margin = 4, size = qr.modules.size;
  const width = (size + margin * 2) * scale;
  assert.equal(decode(width, width, (x, y) => { const cx = Math.floor(x / scale) - margin, cy = Math.floor(y / scale) - margin; return cx >= 0 && cy >= 0 && cx < size && cy < size && qr.modules.get(cy, cx) === 1; }), value);
  const out: { encodings?: { data: string }[] } = {};
  (JsBarcode as unknown as (target: unknown, code: string, options: object) => { render(): void })(out, value, { format: 'CODE128', displayValue: false }).render();
  const bits = out.encodings!.map(x => x.data).join('');
  const w = (bits.length + 40) * 2;
  assert.equal(decode(w, 120, (x, y) => y >= 10 && y < 110 && bits[Math.floor(x / 2) - 20] === '1'), value);
});
