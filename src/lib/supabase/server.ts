import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';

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
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export async function createServerSupabaseClient(
  environment: Environment = serverEnvironment(),
): Promise<SupabaseClient | null> {
  const config = publicConfigSchema.safeParse(environment);
  if (!config.success) return null;

  try {
    const cookieStore = await cookies();
    return createServerClient(
      config.data.NEXT_PUBLIC_SUPABASE_URL,
      config.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookiesToSet) => {
            try {
              for (const cookie of cookiesToSet) {
                cookieStore.set(cookie.name, cookie.value, cookie.options);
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
