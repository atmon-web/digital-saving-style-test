import 'server-only';

import { z } from 'zod';

import { safeAdminDestination } from './require-admin';

export interface LoginState {
  status: 'idle' | 'error' | 'sent' | 'unavailable';
  message?: string;
  email?: string;
  fieldErrors?: { email?: string[] };
}

export interface MagicLinkClient {
  auth: {
    signInWithOtp(input: {
      email: string;
      options: { shouldCreateUser: false; emailRedirectTo: string };
    }): Promise<{ error: unknown }>;
  };
}

const loginSchema = z.object({
  email: z.email('Enter a valid email address.').trim(),
  next: z.string().optional(),
});

const SENT_MESSAGE = 'If this address is approved, a sign-in link is on its way.';

function safeSiteUrl(candidate: string): string {
  try {
    const siteUrl = new URL(candidate);
    if (siteUrl.protocol === 'http:' || siteUrl.protocol === 'https:') {
      return siteUrl.origin;
    }
  } catch {
    // Fall through to the local developer origin.
  }
  return 'http://localhost:3000';
}

export async function requestAdminMagicLink(
  formData: FormData,
  options: { client: MagicLinkClient | null; siteUrl: string },
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    next: formData.get('next') || undefined,
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Enter a valid email address.',
      fieldErrors: { email: ['Enter a valid email address.'] },
    };
  }

  if (!options.client) {
    return {
      status: 'unavailable',
      message: 'Administrator sign-in is not configured for this environment.',
    };
  }

  const intendedRoute = safeAdminDestination(parsed.data.next);
  const callback = new URL('/admin/auth/callback', safeSiteUrl(options.siteUrl));
  callback.searchParams.set('next', intendedRoute);

  await options.client.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: callback.toString(),
    },
  });

  // Deliberately identical for unknown, unlisted and approved addresses.
  return { status: 'sent', message: SENT_MESSAGE, email: parsed.data.email };
}
