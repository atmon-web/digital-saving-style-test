import { AdminOverview } from '@/src/features/admin/admin-overview';
import { AdminShell } from '@/src/features/admin/admin-shell';
import { logoutAction } from '@/src/features/admin/auth/actions';
import {
  AdminAccessDeniedError,
  requireAdmin,
  type AdminAuthClient,
  type AdminIdentity,
} from '@/src/features/admin/auth/require-admin';
import { loadAdminOverview } from '@/src/features/admin/load-admin-overview';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

async function readDashboardIdentity(client: AdminAuthClient | null): Promise<AdminIdentity | null> {
  try {
    return await requireAdmin({
      client,
      intendedRoute: '/admin/dashboard',
    });
  } catch (error) {
    if (!(error instanceof AdminAccessDeniedError)) throw error;
    return null;
  }
}

export default async function AdminDashboardPage() {
  const client = await createServerSupabaseClient();
  const identity = await readDashboardIdentity(client as unknown as AdminAuthClient | null);

  if (!identity) {
    return (
      <main className="grid min-h-screen place-items-center p-5">
        <section className="max-w-md rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-8 text-center">
          <h1 className="text-2xl font-bold">Access denied</h1>
          <p className="mt-3 text-[var(--ink-muted)]">This account is not approved for the administrator workspace.</p>
          <form action={logoutAction} className="mt-6">
            <button className="rounded-full border-2 border-[var(--ink)] px-5 font-semibold" type="submit">Sign out</button>
          </form>
        </section>
      </main>
    );
  }

  const summary = await loadAdminOverview(client);
  return (
    <AdminShell identity={identity} signOutAction={logoutAction}>
      <AdminOverview summary={summary} />
    </AdminShell>
  );
}
