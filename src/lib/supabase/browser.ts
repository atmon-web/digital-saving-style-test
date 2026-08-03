'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

type Environment = Readonly<Record<string, string | undefined>>;

const publicConfigSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().min(1),
});

function browserEnvironment(): Environment {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

export function createBrowserSupabaseClient(
  environment: Environment = browserEnvironment(),
): SupabaseClient | null {
  const config = publicConfigSchema.safeParse(environment);
  if (!config.success) return null;

  try {
    return createBrowserClient(
      config.data.NEXT_PUBLIC_SUPABASE_URL,
      config.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    );
  } catch {
    return null;
  }
}
