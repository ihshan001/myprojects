/**
 * Backup & restore — a single JSON file with every table.
 * Users can save to Files / Google Drive / share it; restore is confirm-gated.
 */

import React, { useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase, resetDatabase } from '../src/db';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, IconButton, Row, Screen } from '../src/ui/components';
import { spacing, useTheme } from '../src/theme';
import { nowIso } from '../src/lib/format';

const TABLES = ['business', 'category', 'product', 'customer', 'sale', 'sale_item', 'payment', 'stock_movement', 'expense', 'contact_payment', 'supplier', 'held_bill', 'activity_log', 'setting'];

export default function BackupScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);
  const reloadBusiness = useAppStore((s) => s.reloadBusiness);
  const reloadCatalog = useAppStore((s) => s.reloadCatalog);
  const reloadCategories = useAppStore((s) => s.reloadCategories);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const backup = async () => {
    setBusy(true);
    try {
      const db = await getDatabase();
      const payload: Record<string, unknown> = { format: 'arro-pos-backup', version: 1, exportedAt: nowIso() };
      for (const table of TABLES) {
        payload[table] = await db.all(`SELECT * FROM ${table}`);
      }
      const json = JSON.stringify(payload, null, 2);
      const name = `arro-pos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      if (Platform.OS === 'web') {
        if (typeof document !== 'undefined') {
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = name;
          a.click();
          URL.revokeObjectURL(url);
        }
        setStatus(t('export.done'));
      } else {
        const file = new FileSystem.File(FileSystem.Paths.cache, name);
        file.create({ overwrite: true });
        file.write(json);
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: name });
        }
        setStatus(t('export.done'));
      }
    } catch (e) {
      setStatus(String(e));
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    setBusy(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
      if (picked.canceled || !picked.assets?.[0]) { setBusy(false); return; }
      const asset = picked.assets[0];
      const text = Platform.OS === 'web'
        ? await (await fetch(asset.uri)).text()
        : await new FileSystem.File(asset.uri).text();
      const data = JSON.parse(text) as Record<string, unknown>;
      if (data.format !== 'arro-pos-backup') {
        setStatus(t('export.invalid'));
        setBusy(false);
        return;
      }
      await resetDatabase();
      const db = await getDatabase();
      for (const table of TABLES) {
        const rows = data[table];
        if (!Array.isArray(rows) || rows.length === 0) continue;
        for (const row of rows as Record<string, unknown>[]) {
          const keys = Object.keys(row);
          const sql = `INSERT OR REPLACE INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
          await db.run(sql, keys.map((k) => (row[k] === null || row[k] === undefined ? null : (row[k] as string | number))));
        }
      }
      await reloadBusiness();
      await reloadCategories();
      await reloadCatalog();
      setStatus(t('export.restored'));
    } catch (e) {
      setStatus(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('export.title')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 12 }}>
        <Card style={{ gap: 10 }}>
          <Row gap={8}>
            <Ionicons name="shield-checkmark-outline" size={20} color={theme.success} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }}>{t('export.backup')}</Text>
          </Row>
          <Text style={{ fontSize: 12, color: theme.textMuted, lineHeight: 17 }}>{t('export.backupHint')}</Text>
          <Button title={t('export.backup')} onPress={backup} loading={busy} icon="download-outline" />
        </Card>
        <Card style={{ gap: 10 }}>
          <Row gap={8}>
            <Ionicons name="cloud-upload-outline" size={20} color={theme.warning} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, flex: 1 }}>{t('export.restore')}</Text>
          </Row>
          <Text style={{ fontSize: 12, color: theme.textMuted, lineHeight: 17 }}>{t('export.restoreConfirm')}</Text>
          <Button title={t('export.restore')} variant="secondary" onPress={restore} loading={busy} icon="cloud-upload-outline" />
        </Card>
        {status ? <Badge tone="info" label={status} /> : null}
        <Card style={{ gap: 6, backgroundColor: theme.surfaceAlt }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSoft }}>{business?.name ?? 'Arro POS'}</Text>
          <Text style={{ fontSize: 11, color: theme.textMuted }}>
            Your data never leaves the device unless you create one of these files yourself.
          </Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
