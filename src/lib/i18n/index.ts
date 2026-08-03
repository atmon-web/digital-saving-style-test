import type { Locale, LocalizedText } from '@/src/domain/types';

export const LOCALE_COOKIE_NAME = 'digital-saving-style-locale';

type TranslationWarning = (message: string) => void;

export function resolveText(
  text: LocalizedText,
  locale: Locale,
  warn: TranslationWarning = console.warn,
): string {
  const requested = locale === 'zh-CN' ? text.zhCN : text.enGB;
  if (requested.trim()) return requested;

  warn(`Missing ${locale} translation`);
  return locale === 'zh-CN' ? text.enGB : text.zhCN;
}

export function readLocale(cookie = typeof document === 'undefined' ? '' : document.cookie): Locale {
  const storedLocale = cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${LOCALE_COOKIE_NAME}=`))
    ?.slice(LOCALE_COOKIE_NAME.length + 1);

  return storedLocale === 'en-GB' || storedLocale === 'zh-CN' ? storedLocale : 'zh-CN';
}

export function writeLocale(locale: Locale): void {
  if (typeof document === 'undefined') return;

  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
