// One language setting for the whole site, aligned with the 12 languages
// supported on space.big5.uk.

export const SUPPORTED_LOCALES = [
  'ko',
  'en',
  'ja',
  'zh',
  'es',
  'fr',
  'de',
  'pt',
  'ru',
  'ar',
  'hi',
  'it',
] as const;

export type AppLang = (typeof SUPPORTED_LOCALES)[number];
export type SiteLocale = AppLang | 'en-GB';

export const LOCALE_NAMES: Record<AppLang, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '中文',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  pt: 'Português',
  ru: 'Русский',
  ar: 'العربية',
  hi: 'हिन्दी',
  it: 'Italiano',
};

export const BCP47_TAGS: Record<AppLang, string> = {
  ko: 'ko-KR',
  en: 'en-GB',
  ja: 'ja-JP',
  zh: 'zh-CN',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  pt: 'pt-PT',
  ru: 'ru-RU',
  ar: 'ar-SA',
  hi: 'hi-IN',
  it: 'it-IT',
};

const KEY = 'big5.locale';

export function isSupportedLocale(value: string | null | undefined): value is AppLang {
  return Boolean(value && (SUPPORTED_LOCALES as readonly string[]).includes(value));
}

export function normalizeLocale(raw?: string | null): AppLang {
  if (!raw) return 'en';
  const base = raw.toLowerCase().trim().split(/[-_]/)[0];
  return isSupportedLocale(base) ? base : 'en';
}

export function detectBrowserLocale(acceptOrNav?: string | null): AppLang {
  const source = acceptOrNav ?? (typeof navigator === 'undefined' ? '' : navigator.language);
  if (!source) return 'en';
  const candidates = source
    .split(',')
    .map((part) => {
      const [tag, qPart] = part.trim().split(';');
      const q = qPart ? Number(qPart.replace(/^\s*q=/i, '')) || 0 : 1;
      return { tag: tag.toLowerCase(), q };
    })
    .sort((a, b) => b.q - a.q);
  for (const { tag } of candidates) {
    const base = tag.split(/[-_]/)[0];
    if (isSupportedLocale(base)) return base;
  }
  return 'en';
}

export function readLocale(): AppLang {
  try {
    if (typeof window !== 'undefined' && window.location?.search) {
      const qLang = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
      if (isSupportedLocale(qLang)) return qLang;
    }
    const saved = globalThis.localStorage?.getItem(KEY);
    if (saved) {
      if (saved === 'en-GB') return 'en';
      if (isSupportedLocale(saved)) return saved;
    }
  } catch {
    /* storage unavailable */
  }
  return detectBrowserLocale();
}

export function writeLocale(locale: SiteLocale): void {
  const normalized = normalizeLocale(locale);
  try {
    globalThis.localStorage?.setItem(KEY, normalized);
  } catch {
    /* storage unavailable */
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = BCP47_TAGS[normalized];
    document.documentElement.dir = normalized === 'ar' ? 'rtl' : 'ltr';
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('big5:locale', { detail: normalized }));
}

export function pickCopy<T>(table: Record<AppLang, T>, locale: SiteLocale): T {
  return table[normalizeLocale(locale)];
}
