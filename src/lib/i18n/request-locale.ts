import { cookies } from 'next/headers';

import type { Locale } from '@/src/domain/types';
import { LOCALE_COOKIE_NAME } from '@/src/lib/i18n';

export function resolveRequestLocale(value?: string, defaultLocale: Locale = 'zh-CN'): Locale {
  return value === 'en-GB' || value === 'zh-CN' ? value : defaultLocale;
}

export async function readRequestLocale(defaultLocale?: Locale): Promise<Locale> {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  if (cookieLocale === 'en-GB' || cookieLocale === 'zh-CN') return cookieLocale;
  let configuredDefault = defaultLocale ?? 'zh-CN';
  if (defaultLocale === undefined) {
    try {
      const { loadPublicContent } = await import('@/src/content/load-public-content');
      configuredDefault = (await loadPublicContent('zh-CN')).settings.defaultLocale;
    } catch {
      // Build/test environments without a server client retain the safe seed default.
    }
  }
  return resolveRequestLocale(cookieLocale, configuredDefault);
}
