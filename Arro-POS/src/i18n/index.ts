/**
 * index.ts — i18next bootstrap.
 * Language order: saved preference → device locale → English.
 * Every screen reads strings through `t()`; no literal copy lives in components.
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager, Platform } from 'react-native';
import * as Localization from 'expo-localization';
import { en } from './locales/en';
import { si } from './locales/si';
import { ta } from './locales/ta';
import { ar } from './locales/ar';
import { de } from './locales/de';
import { fr } from './locales/fr';

export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', rtl: false },
  { code: 'si', label: 'Sinhala', native: 'සිංහල', rtl: false },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', rtl: false },
  { code: 'ar', label: 'Arabic', native: 'العربية', rtl: true },
  { code: 'de', label: 'German', native: 'Deutsch', rtl: false },
  { code: 'fr', label: 'French', native: 'Français', rtl: false },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];

/**
 * Languages whose strings are genuinely translated.
 *
 * Everything else falls back to English for every key. The picker shows that
 * plainly instead of letting a shopkeeper believe they are using a French app
 * that is really English with a French name.
 */
export const TRANSLATED: ReadonlySet<string> = new Set(['en', 'si', 'ta', 'ar']);

export function isTranslated(code: string): boolean {
  return TRANSLATED.has(code);
}

export const resources = {
  en: { translation: en },
  si: { translation: si },
  ta: { translation: ta },
  ar: { translation: ar },
  de: { translation: de },
  fr: { translation: fr },
};

export function isRtl(code: string): boolean {
  return LANGUAGES.find((l) => l.code === code)?.rtl ?? false;
}

export function deviceLanguage(): LanguageCode {
  const locales = Localization.getLocales();
  const tag = locales?.[0]?.languageCode ?? 'en';
  return (LANGUAGES.find((l) => l.code === tag)?.code ?? 'en') as LanguageCode;
}

let initialised = false;

export async function initI18n(saved?: string | null): Promise<string> {
  const language = (saved && resources[saved as LanguageCode] ? saved : deviceLanguage()) as string;
  if (initialised) {
    if (i18n.language !== language) await i18n.changeLanguage(language);
    return language;
  }
  const options = {
    resources,
    lng: language,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnNull: false,
    compatibilityJSON: 'v4',
  };
  await i18n.use(initReactI18next).init(options as never);
  initialised = true;
  const rtl = isRtl(language);
  if (Platform.OS === 'web') {
    // On web, react-native-web reads the document direction; RN's I18nManager
    // does nothing here, so the document itself has to be flipped or Arabic
    // renders with correct text but a left-to-right layout.
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = language;
    }
  } else {
    // Native: RN reads this at layout time. A restart is needed to re-lay out
    // already-mounted trees, which is why the setting applies on next launch.
    if (I18nManager.isRTL !== rtl) {
      I18nManager.allowRTL(rtl);
      I18nManager.forceRTL(rtl);
    }
  }
  return language;
}

export default i18n;
