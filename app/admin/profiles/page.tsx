import { AdminShell } from '@/src/features/admin/admin-shell';
import { logoutAction } from '@/src/features/admin/auth/actions';
import {
  AdminAccessDeniedError,
  requireAdmin,
  type AdminAuthClient,
  type AdminIdentity,
} from '@/src/features/admin/auth/require-admin';
import { ProfileGrid } from '@/src/features/admin/profiles/profile-grid';
import {
  loadAdminProfiles,
  type AdminProfilesClient,
} from '@/src/features/admin/profiles/queries';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

async function readProfilesIdentity(client: AdminAuthClient | null): Promise<AdminIdentity | null> {
  try {
    return await requireAdmin({ client, intendedRoute: '/admin/profiles' });
  } catch (error) {
    if (!(error instanceof AdminAccessDeniedError)) throw error;
    return null;
  }
}

export default async function AdminProfilesPage({
  searchParams,
}: {
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const query = await searchParams;
  const requestedVersion = typeof query.version === 'string' ? query.version : undefined;
  const client = await createServerSupabaseClient();
  const identity = await readProfilesIdentity(client as unknown as AdminAuthClient | null);
  if (!identity) {
    return <main className="grid min-h-screen place-items-center p-5"><p role="alert">Access denied.</p></main>;
  }
  const result = await loadAdminProfiles(client as unknown as AdminProfilesClient | null, requestedVersion);
  return (
    <AdminShell identity={identity} signOutAction={logoutAction}>
      {result.status === 'ready'
        ? <ProfileGrid
            records={result.records}
            selectedVersion={result.selectedVersion!}
            availableVersions={result.availableVersions!}
          />
        : <p className="rounded-[var(--radius-md)] border-2 border-[var(--warning)] bg-[var(--soft-yellow)]/25 p-5" role="alert">{result.message}</p>}
    </AdminShell>
  );
}
