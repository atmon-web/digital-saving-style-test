import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  authCookieConfig,
  hardenAuthCookieOptions,
} from '@/src/lib/supabase/auth-cookies';
import { refreshSupabaseSession } from '@/src/lib/supabase/proxy-session';
import { handleAdminCallbackRequest } from '@/src/features/admin/auth/callback-handler';
import { endAdminSession } from '@/src/features/admin/auth/logout';
import { resolveCanonicalSiteOrigin } from '@/src/features/admin/auth/site-origin';

describe('canonical administrator origin', () => {
  it.each([
    [{ NODE_ENV: 'production' }, null],
    [{ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'http://admin.example.test' }, null],
    [{ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'https://admin.example.test/path' }, null],
    [{ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'https://user:pass@admin.example.test' }, null],
    [{ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'https://admin.example.test' }, 'https://admin.example.test'],
    [{ NODE_ENV: 'development', NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' }, 'http://localhost:3000'],
    [{ NODE_ENV: 'development', NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3000' }, 'http://127.0.0.1:3000'],
    [{ NODE_ENV: 'development', NEXT_PUBLIC_SITE_URL: 'http://admin.example.test' }, null],
  ])('resolves %# without silently falling back', (environment, expected) => {
    expect(resolveCanonicalSiteOrigin(environment)).toBe(expected);
  });
});

describe('callback redirect infrastructure', () => {
  const productionEnvironment = {
    NODE_ENV: 'production',
    NEXT_PUBLIC_SITE_URL: 'https://admin.example.test',
  };

  it('redirects an authorized callback to the canonical origin despite a poisoned Host', async () => {
    const request = new NextRequest(
      'https://attacker.example/admin/auth/callback?code=valid&next=%2Fadmin%2Fsettings',
      { headers: { host: 'attacker.example', 'x-forwarded-host': 'attacker.example' } },
    );
    const completeCallback = vi.fn().mockResolvedValue({
      status: 'authorized',
      identity: { userId: 'admin-1', email: 'admin@example.test' },
    });

    const response = await handleAdminCallbackRequest(request, {
      environment: productionEnvironment,
      createClient: vi.fn().mockResolvedValue({}),
      completeCallback,
    });

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://admin.example.test/admin/settings');
  });

  it('uses the canonical origin for callback errors too', async () => {
    const request = new NextRequest('https://attacker.example/admin/auth/callback?code=expired');

    const response = await handleAdminCallbackRequest(request, {
      environment: productionEnvironment,
      createClient: vi.fn().mockResolvedValue({}),
      completeCallback: vi.fn().mockResolvedValue({ status: 'invalid' }),
    });

    expect(response.headers.get('location')).toBe(
      'https://admin.example.test/admin/login?reason=invalid-link',
    );
  });

  it('uses the canonical unavailable redirect when callback processing throws', async () => {
    const request = new NextRequest('https://attacker.example/admin/auth/callback?code=valid');

    const response = await handleAdminCallbackRequest(request, {
      environment: productionEnvironment,
      createClient: vi.fn().mockRejectedValue(new Error('Supabase unavailable')),
      completeCallback: vi.fn(),
    });

    expect(response.headers.get('location')).toBe(
      'https://admin.example.test/admin/login?reason=unavailable',
    );
  });

  it.each([
    [{ NODE_ENV: 'production' }],
    [{ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'http://admin.example.test' }],
    [{ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'not a URL' }],
  ])('fails closed before exchanging a code for invalid production configuration', async (environment) => {
    const completeCallback = vi.fn();
    const response = await handleAdminCallbackRequest(
      new NextRequest('https://attacker.example/admin/auth/callback?code=valid'),
      {
        environment,
        createClient: vi.fn(),
        completeCallback,
      },
    );

    expect(response.status).toBe(503);
    expect(response.headers.get('location')).toBeNull();
    expect(completeCallback).not.toHaveBeenCalled();
  });
});

describe('Supabase auth cookie policy', () => {
  it('derives the exact project-scoped namespace and hardened production defaults', () => {
    expect(authCookieConfig({
      NODE_ENV: 'production',
      NEXT_PUBLIC_SUPABASE_URL: 'https://project-ref.supabase.co',
    })).toEqual({
      name: 'sb-project-ref-auth-token',
      path: '/',
      sameSite: 'lax',
      httpOnly: true,
      secure: true,
    });
  });

  it('preserves Supabase chunk expiry options while enforcing the auth policy', () => {
    expect(hardenAuthCookieOptions(
      { maxAge: 0, expires: new Date(0), domain: 'example.test' },
      true,
    )).toEqual({
      maxAge: 0,
      expires: new Date(0),
      domain: 'example.test',
      path: '/',
      sameSite: 'lax',
      httpOnly: true,
      secure: true,
    });
  });
});

describe('proxy session refresh', () => {
  const environment = {
    NODE_ENV: 'production',
    NEXT_PUBLIC_SUPABASE_URL: 'https://project-ref.supabase.co',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
  };

  it('keeps login and callback reachable when refresh throws', async () => {
    const createClient = vi.fn(() => ({
      auth: { getUser: vi.fn().mockRejectedValue(new Error('network down')) },
    }));

    for (const path of ['/admin/login', '/admin/auth/callback?code=one-time']) {
      const response = await refreshSupabaseSession(
        new NextRequest(`https://admin.example.test${path}`),
        { environment, createClient },
      );
      expect(response.status).toBe(200);
      expect(response.headers.get('location')).toBeNull();
    }
  });

  it('writes refreshed chunks with hardened attributes and no-cache headers', async () => {
    const createClient = vi.fn((_url: string, _key: string, options: {
      cookies: { setAll(cookies: unknown[], headers: Record<string, string>): void };
    }) => {
      options.cookies.setAll([
        {
          name: 'sb-project-ref-auth-token.0',
          value: 'chunk',
          options: { maxAge: 3600 },
        },
      ], { 'Cache-Control': 'private, no-store' });
      return { auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) } };
    });

    const response = await refreshSupabaseSession(
      new NextRequest('https://admin.example.test/admin/login'),
      { environment, createClient },
    );
    const setCookie = response.headers.get('set-cookie') ?? '';

    expect(setCookie).toContain('sb-project-ref-auth-token.0=chunk');
    expect(setCookie).toContain('Path=/');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=lax');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });
});

describe('administrator logout', () => {
  it('clears only local project auth cookies even when remote sign-out fails', async () => {
    const signOut = vi.fn().mockResolvedValue({ error: { message: 'network down' } });
    const clearLocalAuthCookies = vi.fn().mockResolvedValue(true);

    await expect(endAdminSession(
      { auth: { signOut } },
      clearLocalAuthCookies,
    )).resolves.toBe('local-only');
    expect(clearLocalAuthCookies).toHaveBeenCalledOnce();
  });

  it('does not report completion when local auth cookies cannot be cleared', async () => {
    await expect(endAdminSession(
      { auth: { signOut: vi.fn().mockResolvedValue({ error: null }) } },
      vi.fn().mockResolvedValue(false),
    )).rejects.toThrow('Could not clear the local administrator session.');
  });
});
