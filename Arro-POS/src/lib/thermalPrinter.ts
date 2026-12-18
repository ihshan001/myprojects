/**
 * Bluetooth thermal printing — the radio half.
 *
 * The byte sequences live in escpos.ts and are tested there. This file only
 * moves those bytes to a printer, so if printing fails it is either the radio
 * or the printer, never the layout.
 *
 * Deliberately narrow: it finds printers with the common service UUIDs, writes
 * in MTU-sized chunks with a small delay, and reports exactly which step failed.
 * "Printer not found" and "the printer rejected the write" are different
 * problems for the person standing at the counter.
 */

import { PermissionsAndroid, Platform } from 'react-native';
import { BleManager, type Characteristic, type Device } from 'react-native-ble-plx';
import { base64FromBytes } from './escpos';

/**
 * Most cheap thermal printers use one of these GATT services for their data
 * characteristic. The values are from the ESC/POS-over-BLE ecosystem, not an
 * official standard - there is no standard, which is why the app has to try
 * several rather than ask once.
 */
const PRINT_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // the most common
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 style modules
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
];

export type PrintFailure =
  | 'permission'
  | 'bluetooth-off'
  | 'not-found'
  | 'not-connected'
  | 'write-failed';

export interface BtPrinter {
  id: string;
  name: string;
  battery: number | null;
}

let manager: BleManager | null = null;

/** One manager for the process; creating a second one breaks BLE on Android. */
function getManager(): BleManager {
  if (!manager) manager = new BleManager();
  return manager;
}

export async function requestBluetoothPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const api = typeof Platform.Version === 'number' ? Platform.Version : 0;
  // Android 12+ needs BLUETOOTH_SCAN/CONNECT; older versions need location,
  // which is why one API level check guards two different permission sets.
  if (api >= 31) {
    const res = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
    return Object.values(res).every((r) => r === PermissionsAndroid.RESULTS.GRANTED);
  }
  const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  return res === PermissionsAndroid.RESULTS.GRANTED;
}

export async function scanForPrinters(ms = 8000): Promise<BtPrinter[]> {
  const ok = await requestBluetoothPermission();
  if (!ok) throw new Error('permission');

  const state = await getManager().state();
  if (state !== 'PoweredOn') throw new Error('bluetooth-off');

  const found = new Map<string, BtPrinter>();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      getManager().stopDeviceScan();
      resolve([...found.values()]);
    }, ms);

    getManager().startDeviceScan(null, { allowDuplicates: false }, (err, device) => {
      if (err) {
        clearTimeout(timer);
        getManager().stopDeviceScan();
        reject(new Error(`scan: ${err.message}`));
        return;
      }
      if (!device?.name) return; // unnamed devices are never the printer
      // A printer advertises either a known service or a name that says so.
      const looksLikePrinter =
        /print|pos|thermal|rpp|esc|btp|mtp|xp-\d|gp-\d/i.test(device.name) ||
        (device.serviceUUIDs ?? []).some((u) => PRINT_SERVICES.includes(u.toLowerCase()));
      if (!looksLikePrinter) return;
      found.set(device.id, { id: device.id, name: device.name, battery: null });
      // Show results as they arrive rather than waiting the full window.
      resolve([...found.values()]);
    });
  });
}

function findPrintCharacteristic(chars: Characteristic[]): Characteristic | null {
  for (const service of PRINT_SERVICES) {
    const hit = chars.find(
      (c) => service === (c.serviceUUID ?? '').toLowerCase() && c.isWritableWithResponse !== false,
    );
    if (hit) return hit;
  }
  // Fall back to any writable characteristic: some printers use a service UUID
  // that is not on the list but still expose a writable data pipe.
  return chars.find((c) => c.isWritableWithResponse || c.isWritableWithoutResponse) ?? null;
}

export async function sendToPrinter(deviceId: string, bytes: Uint8Array): Promise<void> {
  const m = getManager();
  await requestBluetoothPermission();

  let device: Device;
  try {
    device = await m.connectToDevice(deviceId, { timeout: 10000 });
  } catch {
    throw new Error('not-connected');
  }

  try {
    await device.discoverAllServicesAndCharacteristics();
    // Collect the characteristics of every service, then let the selector pick.
    // Querying a single guessed service is how a printer that is perfectly
    // reachable gets reported as "refused the data".
    const services = await device.services();
    const perService = await Promise.all(
      services.map((svc: { uuid: string }) =>
        device.characteristicsForService(svc.uuid).catch(() => [] as Characteristic[]),
      ),
    );
    const all = perService.flat();
    const target = findPrintCharacteristic(all);
    if (!target) throw new Error('write-failed');

    // Chunked writes: a 4KB receipt in one MTU-sized frame is dropped by most
    // printers, and the failure is silent.
    const CHUNK = 180;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      const slice = bytes.slice(i, i + CHUNK);
      const b64 = base64FromBytes(slice);
      // eslint-disable-next-line no-await-in-loop
      await device.writeCharacteristicWithResponseForService(target.serviceUUID, target.uuid, b64);
      // The printer's buffer fills faster than it prints; a short gap keeps the
      // tail of a long receipt from being truncated.
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 20));
    }
  } catch (e) {
    if (e instanceof Error && e.message === 'write-failed') throw e;
    throw new Error('write-failed');
  } finally {
    try { await device.cancelConnection(); } catch { /* already gone */ }
  }
}

export function failureMessage(code: string): string {
  switch (code) {
    case 'permission': return 'Bluetooth permission was denied.';
    case 'bluetooth-off': return 'Bluetooth is off.';
    case 'not-found': return 'No printer was found nearby.';
    case 'not-connected': return 'Could not connect. Is the printer on and in range?';
    case 'write-failed': return 'Connected, but the printer refused the data.';
    default: return code;
  }
}
