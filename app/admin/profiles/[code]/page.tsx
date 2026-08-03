import { notFound } from 'next/navigation';

import { AdminShell } from '@/src/features/admin/admin-shell';
import { logoutAction } from '@/src/features/admin/auth/actions';
import {
  AdminAccessDeniedError,
  requireAdmin,
  type AdminAuthClient,
  type AdminIdentity,
} from '@/src/features/admin/auth/require-admin';
import { ProfileForm } from '@/src/features/admin/profiles/profile-form';
import {
  loadAdminProfile,
  loadPublishedTestVersion,
  type AdminProfilesClient,
} from '@/src/features/admin/profiles/queries';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

async function readEditorIdentity(
  client: AdminAuthClient | null,
  code: string,
): Promise<AdminIdentity | null> {
  try {
    return await requireAdmin({ client, intendedRoute: `/admin/profiles/${code}` });
  } catch (error) {
    if (!(error instanceof AdminAccessDeniedError)) throw error;
    return null;
  }
}

export default async function AdminProfileEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const [{ code }, query] = await Promise.all([params, searchParams]);
  const requestedVersion = typeof query.version === 'string' ? query.version : undefined;
  const client = await createServerSupabaseClient();
  const identity = await readEditorIdentity(client as unknown as AdminAuthClient | null, code);
  if (!identity) {
    return <main className="grid min-h-screen place-items-center p-5"><p role="alert">Access denied.</p></main>;
  }
  const profileClient = client as unknown as AdminProfilesClient | null;
  const [record, publishedTestVersion] = await Promise.all([
    loadAdminProfile(profileClient, code, requestedVersion),
    loadPublishedTestVersion(profileClient),
  ]);
  if (!record || !publishedTestVersion) notFound();
  return (
    <AdminShell identity={identity} signOutAction={logoutAction}>
      <div className="mb-7">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">Profile editor · {record.status}</p>
        <h1 className="mt-2 text-3xl font-bold">{record.profile.code} · {record.profile.name.enGB}</h1>
      </div>
      <ProfileForm
        profile={record.profile}
        draftVersion={publishedTestVersion}
        imagePreviewUrl={record.previewImageUrl}
      />
    </AdminShell>
  );
}
