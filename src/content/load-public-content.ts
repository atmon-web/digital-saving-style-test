import { createContentRepository, type ContentBundle } from '@/src/content/repository';
import type { Locale } from '@/src/domain/types';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

export async function loadPublicContent(locale: Locale): Promise<ContentBundle> {
  const client = await createServerSupabaseClient();
  return createContentRepository(client).getBundle(locale);
}
