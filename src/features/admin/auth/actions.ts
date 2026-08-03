'use server';

import { redirect } from 'next/navigation';

import { createServerSupabaseClient } from '@/src/lib/supabase/server';
import {
  requestAdminMagicLink,
  type LoginState,
  type MagicLinkClient,
} from './magic-link';

export type { LoginState } from './magic-link';

export async function loginAction(
  _previousState: LoginState | null,
  formData: FormData,
): Promise<LoginState> {
  const client = await createServerSupabaseClient();
  return requestAdminMagicLink(formData, {
    client: client as MagicLinkClient | null,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  });
}

export async function logoutAction(): Promise<never> {
  const client = await createServerSupabaseClient();
  if (client) await client.auth.signOut();
  redirect('/admin/login');
}
