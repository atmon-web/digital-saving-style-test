import type { CookieOptions, CookieOptionsWithName } from '@supabase/ssr';

export type SupabaseCookieEnvironment = Readonly<Record<string, string | undefined>>;

export function authCookieConfig(
  environment: SupabaseCookieEnvironment,
): CookieOptionsWithName | null {
  const candidate = environment.NEXT_PUBLIC_SUPABASE_URL;
  if (!candidate) return null;

  try {
    const url = new URL(candidate);
    const projectRef = url.hostname.split('.')[0];
    if (!projectRef) return null;

    return {
      name: `sb-${projectRef}-auth-token`,
      path: '/',
      sameSite: 'lax',
      httpOnly: true,
      secure: environment.NODE_ENV === 'production',
    };
  } catch {
    return null;
  }
}

export function hardenAuthCookieOptions(
  options: CookieOptions,
  secure: boolean,
): CookieOptions {
  return {
    ...options,
    path: '/',
    sameSite: 'lax',
    httpOnly: true,
    secure,
  };
}
