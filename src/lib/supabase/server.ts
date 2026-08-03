import 'server-only';

import { clearAuthCookiesAtScopes, createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';

import { authCookieConfig, hardenAuthCookieOptions } from './auth-cookies';

type Environment = Readonly<Record<string, string | undefined>>;

const publicConfigSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().min(1),
});

const serviceConfigSchema = publicConfigSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().min(1),
});

function serverEnvironment(): Environment {
  return {
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export async function createServerSupabaseClient(
  environment: Environment = serverEnvironment(),
): Promise<SupabaseClient | null> {
  const config = publicConfigSchema.safeParse(environment);
  const cookieOptions = authCookieConfig(environment);
  if (!config.success || !cookieOptions) return null;

  try {
    const cookieStore = await cookies();
    return createServerClient(
      config.data.NEXT_PUBLIC_SUPABASE_URL,
      config.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        cookieOptions,
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookiesToSet) => {
            try {
              for (const cookie of cookiesToSet) {
                cookieStore.set(
                  cookie.name,
                  cookie.value,
                  hardenAuthCookieOptions(cookie.options, cookieOptions.secure === true),
                );
              }
            } catch {
              // Server Components cannot always write response cookies.
            }
          },
        },
      },
    );
  } catch {
    return null;
  }
}

export function createAnonymousSupabaseClient(
  environment: Environment = serverEnvironment(),
): SupabaseClient | null {
  const config = publicConfigSchema.safeParse(environment);
  if (!config.success) return null;
  try {
    return createClient(
      config.data.NEXT_PUBLIC_SUPABASE_URL,
      config.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
    );
  } catch {
    return null;
  }
}

export async function clearLocalSupabaseAuthCookies(
  environment: Environment = serverEnvironment(),
): Promise<boolean> {
  const cookieOptions = authCookieConfig(environment);
  if (!cookieOptions?.name) return false;

  try {
    const cookieStore = await cookies();
    await clearAuthCookiesAtScopes({
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        for (const cookie of cookiesToSet) {
          cookieStore.set(
            cookie.name,
            cookie.value,
            hardenAuthCookieOptions(cookie.options, cookieOptions.secure === true),
          );
        }
      },
      storageKey: cookieOptions.name,
      scopes: [cookieOptions],
    });
    return true;
  } catch {
    return false;
  }
}

export function createServiceRoleSupabaseClient(
  environment: Environment = serverEnvironment(),
): SupabaseClient | null {
  const config = serviceConfigSchema.safeParse(environment);
  if (!config.success) return null;

  try {
    return createClient(
      config.data.NEXT_PUBLIC_SUPABASE_URL,
      config.data.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  } catch {
    return null;
  }
}
