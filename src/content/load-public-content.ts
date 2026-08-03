import { createContentRepository, type ContentBundle } from '@/src/content/repository';
import type { Locale } from '@/src/domain/types';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

type Environment = Readonly<Record<string, string | undefined>>;

export async function loadPublicContent(
  locale: Locale,
  environment: Environment = process.env,
): Promise<ContentBundle> {
  if (environment.LOCAL_CONTENT_ONLY === '1') {
    return createContentRepository(null).getBundle(locale);
  }

  const client = await createServerSupabaseClient();
  return createContentRepository(client).getBundle(locale);
}
