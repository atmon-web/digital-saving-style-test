import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { redirect as nextRedirect } from 'next/navigation';

import { createServerSupabaseClient } from '@/src/lib/supabase/server';

export interface AdminIdentity {
  userId: string;
  email: string;
}

export type AdminAuthorization =
  | { status: 'authorized'; identity: AdminIdentity }
  | { status: 'unauthenticated' }
  | { status: 'denied' }
  | { status: 'unavailable' };

export interface AdminAuthClient {
  auth: {
    getUser(): Promise<{
      data: { user: { id: string; email?: string } | null };
      error: unknown;
    }>;
  };
  from(table: string): {
    select(columns: string): {
      eq(column: string, value: string | boolean): {
        eq(column: string, value: string | boolean): {
          maybeSingle(): PromiseLike<{ data: { user_id: string } | null; error: unknown }>;
        };
      };
    };
  };
}

export class AdminAccessDeniedError extends Error {
  constructor() {
    super('Access denied.');
    this.name = 'AdminAccessDeniedError';
  }
}

export function safeAdminDestination(candidate?: string | null): string {
  if (!candidate || candidate.includes('\\') || /[\u0000-\u001f]/.test(candidate)) {
    return '/admin/dashboard';
  }

  try {
    const destination = new URL(candidate, 'https://admin.local');
    const isAdminRoute = destination.origin === 'https://admin.local'
      && destination.pathname.startsWith('/admin/');
    const isAuthRoute = destination.pathname === '/admin/login'
      || destination.pathname.startsWith('/admin/auth/');

    if (!isAdminRoute || isAuthRoute) return '/admin/dashboard';
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return '/admin/dashboard';
  }
}

export async function getAdminAuthorization(
  client: AdminAuthClient | null,
): Promise<AdminAuthorization> {
  if (!client) return { status: 'unavailable' };

  const { data: userData, error: userError } = await client.auth.getUser();
  const user = userData.user;
  if (userError || !user) return { status: 'unauthenticated' };

  const { data: profile, error: profileError } = await client
    .from('admin_profiles')
    .select('user_id')
    .eq('user_id', user.id)
    .eq('active', true)
    .maybeSingle();

  if (profileError || profile?.user_id !== user.id) return { status: 'denied' };

  return {
    status: 'authorized',
    identity: { userId: user.id, email: user.email ?? 'Administrator' },
  };
}

interface RequireAdminOptions {
  client?: AdminAuthClient | null;
  intendedRoute?: string;
  redirect?: (path: string) => never;
}

export async function requireAdmin(
  options: RequireAdminOptions = {},
): Promise<AdminIdentity> {
  const createdClient = options.client === undefined
    ? await createServerSupabaseClient() as SupabaseClient | null
    : null;
  const client = options.client === undefined
    ? createdClient as unknown as AdminAuthClient | null
    : options.client;
  const authorization = await getAdminAuthorization(client);

  if (authorization.status === 'authorized') return authorization.identity;
  if (authorization.status === 'denied') throw new AdminAccessDeniedError();

  const redirect = options.redirect ?? nextRedirect;
  if (authorization.status === 'unavailable') {
    return redirect('/admin/login?reason=unavailable');
  }

  const intendedRoute = safeAdminDestination(options.intendedRoute);
  return redirect(`/admin/login?next=${encodeURIComponent(intendedRoute)}`);
}
