import { cookies } from 'next/headers';

import type { Locale } from '@/src/domain/types';
import { LOCALE_COOKIE_NAME } from '@/src/lib/i18n';

export function resolveRequestLocale(value?: string): Locale {
  return value === 'en-GB' || value === 'zh-CN' ? value : 'zh-CN';
}

export async function readRequestLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return resolveRequestLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
}
