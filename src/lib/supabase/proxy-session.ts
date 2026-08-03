import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

import {
  authCookieConfig,
  hardenAuthCookieOptions,
  type SupabaseCookieEnvironment,
} from './auth-cookies';

interface ProxyClient {
  auth: { getUser(): Promise<unknown> };
}

interface ProxyClientOptions {
  cookieOptions: NonNullable<ReturnType<typeof authCookieConfig>>;
  cookies: {
    getAll(): { name: string; value: string }[];
    setAll(
      cookies: { name: string; value: string; options: Record<string, unknown> }[],
      headers: Record<string, string>,
    ): void;
  };
}

type ProxyClientFactory = (
  url: string,
  key: string,
  options: ProxyClientOptions,
) => ProxyClient;

interface RefreshDependencies {
  environment: SupabaseCookieEnvironment;
  createClient?: ProxyClientFactory;
}

export async function refreshSupabaseSession(
  request: NextRequest,
  dependencies: RefreshDependencies,
): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const url = dependencies.environment.NEXT_PUBLIC_SUPABASE_URL;
  const key = dependencies.environment.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const cookieOptions = authCookieConfig(dependencies.environment);
  if (!url || !key?.trim() || !cookieOptions) return response;

  const secure = cookieOptions.secure === true;
  const factory = dependencies.createClient
    ?? createServerClient as unknown as ProxyClientFactory;

  try {
    const client = factory(url, key, {
      cookieOptions,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const cookie of cookiesToSet) {
            request.cookies.set(cookie.name, cookie.value);
          }
          response = NextResponse.next({ request });
          for (const cookie of cookiesToSet) {
            response.cookies.set(
              cookie.name,
              cookie.value,
              hardenAuthCookieOptions(cookie.options, secure),
            );
          }
          for (const [header, value] of Object.entries(headers)) {
            response.headers.set(header, value);
          }
        },
      },
    });

    try {
      await client.auth.getUser();
    } catch {
      // A refresh outage must not make the public login or callback unreachable.
    }
  } catch {
    // Invalid runtime/network state is handled by the protected route guard.
  }

  return response;
}
