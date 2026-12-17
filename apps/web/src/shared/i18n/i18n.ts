import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en.js';
import { vi } from './locales/vi.js';

export const SUPPORTED_LANGUAGES = ['en', 'vi'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = 'melofy_lang';

export function parseLanguage(raw: unknown): AppLanguage | null {
  if (raw === 'en' || raw === 'vi') {
    return raw;
  }
  return null;
}

export function readStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') {
    return 'en';
  }
  try {
    return parseLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)) ?? 'en';
  } catch {
    return 'en';
  }
}

export function writeStoredLanguage(lang: AppLanguage): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota/security failures cleanly
  }
}

export async function setAppLanguage(lang: AppLanguage): Promise<void> {
  writeStoredLanguage(lang);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
  await i18next.changeLanguage(lang);
}

if (!i18next.isInitialized) {
  const initialLng = readStoredLanguage();
  if (typeof document !== 'undefined') {
    document.documentElement.lang = initialLng;
  }
  void i18next.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      vi: { translation: vi },
    },
    lng: initialLng,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    returnNull: false,
  });
}

export default i18next;
