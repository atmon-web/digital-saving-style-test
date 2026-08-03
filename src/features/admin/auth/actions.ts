'use server';

import { redirect } from 'next/navigation';

import {
  clearLocalSupabaseAuthCookies,
  createServerSupabaseClient,
} from '@/src/lib/supabase/server';
import { endAdminSession } from './logout';
import {
  requestAdminMagicLink,
  type LoginState,
  type MagicLinkClient,
} from './magic-link';
import { resolveCanonicalSiteOrigin } from './site-origin';

export type { LoginState } from './magic-link';

export async function loginAction(
  _previousState: LoginState | null,
  formData: FormData,
): Promise<LoginState> {
  const client = await createServerSupabaseClient();
  return requestAdminMagicLink(formData, {
    client: client as MagicLinkClient | null,
    siteOrigin: resolveCanonicalSiteOrigin(process.env),
  });
}

export async function logoutAction(): Promise<never> {
  const client = await createServerSupabaseClient();
  await endAdminSession(client, clearLocalSupabaseAuthCookies);
  redirect('/admin/login');
}
