import { notFound } from 'next/navigation';

import { loadPublicContent } from '@/src/content/load-public-content';
import type { Dimension } from '@/src/domain/types';
import {
  requireAdmin,
  type AdminAuthClient,
} from '@/src/features/admin/auth/require-admin';
import {
  loadAdminProfile,
  type AdminProfilesClient,
} from '@/src/features/admin/profiles/queries';
import { ResultPage } from '@/src/features/results/result-page';
import { readRequestLocale } from '@/src/lib/i18n/request-locale';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

const PREVIEW_PERCENTAGES: Record<Dimension, number> = {
  collection: 25,
  organization: 50,
  retention: 75,
  revisiting: 85,
};

export default async function AdminProfilePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const [{ code }, query] = await Promise.all([params, searchParams]);
  const version = typeof query.version === 'string' ? query.version : undefined;
  const client = await createServerSupabaseClient();
  await requireAdmin({
    client: client as unknown as AdminAuthClient | null,
    intendedRoute: `/admin/profiles/${code}/preview${version ? `?version=${encodeURIComponent(version)}` : ''}`,
  });
  const record = await loadAdminProfile(client as unknown as AdminProfilesClient | null, code, version);
  if (!record || record.status !== 'draft') notFound();

  const locale = await readRequestLocale();
  const publicContent = await loadPublicContent(locale);
  const previewProfile = {
    ...record.profile,
    image: {
      ...record.profile.image,
      original: record.previewOriginalUrl || record.profile.image.original,
      optimized: record.previewImageUrl || record.profile.image.optimized,
    },
  };
  const previewContent = {
    ...publicContent,
    profiles: publicContent.profiles.map((profile) => (
      profile.code === previewProfile.code ? previewProfile : profile
    )),
  };

  return (
    <ResultPage
      content={previewContent}
      initialLocale={locale}
      previewLabel="Administrator preview only · 25%, 50%, 75% and 85% are representative display data · nothing here is published"
      previewPercentages={PREVIEW_PERCENTAGES}
      resultCode={record.profile.code}
    />
  );
}
