/**
 * BarcodeScanner — a full-screen camera sheet used to add products by barcode.
 * Uses expo-camera's native scanner (Google ML Kit under the hood on Android).
 */

import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Button, Row } from './components';
import { radius, spacing } from '../theme';
import { ALL_BARCODE_TYPES, readScannerFormats, type BarcodeType } from '../lib/scannerConfig';

export function BarcodeScanner({
  visible, onClose, onScanned, message,
}: {
  visible: boolean;
  onClose: () => void;
  onScanned: (code: string) => void;
  message?: string | null;
}) {
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const [locked, setLocked] = useState(false);
  const [formats, setFormats] = useState<BarcodeType[]>([...ALL_BARCODE_TYPES]);

  useEffect(() => {
    if (!visible) setLocked(false);
  }, [visible]);

  // Cheap formats make scanning slower and misread more often, so the sheet
  // only listens to what the shop actually sells.
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    void readScannerFormats().then((f) => { if (alive) setFormats(f); });
    return () => { alive = false; };
  }, [visible]);

  const handleScan = (data: string) => {
    if (locked) return;
    setLocked(true);
    onScanned(data);
    setTimeout(() => setLocked(false), 1200);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: formats }}
            onBarcodeScanned={({ data }) => handleScan(data)}
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md }}>
            <Ionicons name="camera-outline" size={42} color="#fff" />
            <Text style={{ color: '#fff', textAlign: 'center', fontSize: 15 }}>{t('scanner.permission')}</Text>
            <Button title={t('scanner.grantPermission')} onPress={() => void requestPermission()} />
          </View>
        )}

        <View style={styles.overlay} pointerEvents="box-none">
          <Row style={{ justifyContent: 'space-between', padding: spacing.lg }}>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel={t('action.close')}>
              <Ionicons name="close" size={24} color="#fff" />
            </Pressable>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{t('scanner.title')}</Text>
            <View style={{ width: 44 }} />
          </Row>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <View style={styles.frame} />
            <Text style={{ color: 'rgba(255,255,255,0.85)', marginTop: 16, fontSize: 13, textAlign: 'center', paddingHorizontal: 24 }}>
              {message ?? t('products.scanHint')}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-start' },
  closeBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },
  frame: {
    width: 250, height: 170, borderRadius: radius.lg, borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
});
