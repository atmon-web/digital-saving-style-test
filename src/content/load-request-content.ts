import { cache } from 'react';

import { loadPublicContent } from '@/src/content/load-public-content';
import { readRequestLocale } from '@/src/lib/i18n/request-locale';

export const loadRequestContent = cache(async () => {
  const content = await loadPublicContent('zh-CN');
  const locale = await readRequestLocale(content.settings.defaultLocale);
  return { content, locale };
});
