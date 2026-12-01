/**
 * Receipt templates — the header/body/footer text printed on a bill.
 * The default template is what the receipt screen uses.
 */

import { useCallback, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db';
import {
  deleteTemplate, listTemplates, saveTemplate, setDefaultTemplate,
} from '../src/db/repositories/backoffice';
import { useAppStore } from '../src/state/useAppStore';
import { Badge, Button, Card, Chip, EmptyState, ErrorBanner, Field, IconButton, Row, Screen } from '../src/ui/components';
import { radius, spacing, useTheme } from '../src/theme';
import type { PrintTemplate } from '../src/core/types';

import { runAction } from '../src/lib/runAction';
const WIDTHS: PrintTemplate['width'][] = ['58', '80', 'a4'];

export default function TemplatesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const business = useAppStore((s) => s.business);

  const [list, setList] = useState<PrintTemplate[]>([]);
  const [name, setName] = useState('');
  const [width, setWidth] = useState<PrintTemplate['width']>('58');
  const [header, setHeader] = useState('');
  const [footer, setFooter] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!business) return;
    const db = await getDatabase();
    setList(await listTemplates(db, business.id));
  }, [business]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    if (!business || !name.trim()) return;
    await runAction(async () => {
      const db = await getDatabase();
      await saveTemplate(db, {
        businessId: business.id, name: name.trim(), width,
        header: header.trim() || null, footer: footer.trim() || null,
      });
      setName(''); setHeader(''); setFooter('');
      await load();
    }, {
      setBusy,
      onError: setErr,
    });
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" onPress={() => router.back()} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, flex: 1 }}>{t('templates.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 10, paddingBottom: insets.bottom + spacing.lg }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={err} onDismiss={() => setErr(null)} dismissLabel={t('ui.dismiss')} />
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSoft }}>{t('templates.new')}</Text>
          <Field label={t('templates.name')} value={name} onChangeText={setName} placeholder="Default" />
          <Row gap={8}>
            {WIDTHS.map((w) => (
              <Chip key={w} label={w === 'a4' ? 'A4' : `${w}mm`} selected={width === w} onPress={() => setWidth(w)} />
            ))}
          </Row>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('templates.header')}</Text>
          <TextInput
            value={header}
            onChangeText={setHeader}
            multiline
            placeholder={t('templates.headerPlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={{ minHeight: 50, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 10, color: theme.text, backgroundColor: theme.surfaceAlt }}
          />
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{t('templates.footer')}</Text>
          <TextInput
            value={footer}
            onChangeText={setFooter}
            multiline
            placeholder={t('templates.footerPlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={{ minHeight: 50, borderWidth: 1, borderColor: theme.border, borderRadius: radius.md, padding: 10, color: theme.text, backgroundColor: theme.surfaceAlt }}
          />
          <Button title={t('templates.save')} onPress={add} loading={busy} disabled={busy || !name.trim()} icon="print-outline" />
        </Card>

        {list.length === 0 ? (
          <EmptyState icon="print-outline" title={t('templates.empty')} body={t('templates.emptyBody')} />
        ) : (
          list.map((tpl) => (
            <Card key={tpl.id} style={{ padding: spacing.md, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{tpl.name}</Text>
                {tpl.isDefault ? <Badge tone="success" label={t('templates.default')} /> : <Badge tone="neutral" label={tpl.width === 'a4' ? 'A4' : `${tpl.width}mm`} />}
              </Row>
              {tpl.header ? <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={2}>{tpl.header}</Text> : null}
              <Row style={{ justifyContent: 'space-between' }}>
                {!tpl.isDefault ? (
                  <Text
                    onPress={() => void (async () => {
                      const db = await getDatabase();
                      await setDefaultTemplate(db, business!.id, tpl.id);
                      await load();
                    })()}
                    style={{ fontSize: 12, fontWeight: '700', color: theme.primary }}
                  >
                    {t('templates.makeDefault')}
                  </Text>
                ) : <View />}
                <Text
                  onPress={() => void (async () => {
                    const db = await getDatabase();
                    await deleteTemplate(db, tpl.id);
                    await load();
                  })()}
                  style={{ fontSize: 12, fontWeight: '700', color: theme.danger }}
                >
                  {t('action.delete')}
                </Text>
              </Row>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
