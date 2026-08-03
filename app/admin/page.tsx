import { redirect } from 'next/navigation';

import {
  getAdminAuthorization,
  type AdminAuthorization,
  type AdminAuthClient,
} from '@/src/features/admin/auth/require-admin';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

async function readAdminIndexAuthorization(): Promise<AdminAuthorization> {
  try {
    const client = await createServerSupabaseClient();
    return await getAdminAuthorization(client as unknown as AdminAuthClient | null);
  } catch {
    return { status: 'unavailable' };
  }
}

export default async function AdminIndexPage() {
  const authorization = await readAdminIndexAuthorization();

  if (authorization.status === 'authorized') {
    redirect('/admin/dashboard');
  }
  if (authorization.status === 'unavailable') {
    redirect('/admin/login?reason=unavailable');
  }
  redirect('/admin/login?next=%2Fadmin%2Fdashboard');
}
