import { beforeEach, describe, expect, it, vi } from 'vitest';

const cookieStore = vi.hoisted(() => ({
  getAll: vi.fn<() => { name: string; value: string }[]>(() => []),
  set: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => cookieStore,
}));

import { createBrowserSupabaseClient } from '@/src/lib/supabase/browser';
import {
  clearLocalSupabaseAuthCookies,
  createAnonymousSupabaseClient,
  createServerSupabaseClient,
  createServiceRoleSupabaseClient,
} from '@/src/lib/supabase/server';

const publicEnvironment = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'public-anon-key',
};

beforeEach(() => {
  cookieStore.getAll.mockReset();
  cookieStore.getAll.mockReturnValue([]);
  cookieStore.set.mockReset();
});

describe('Supabase adapters', () => {
  it('returns null for missing or malformed browser configuration', () => {
    expect(createBrowserSupabaseClient({})).toBeNull();
    expect(createBrowserSupabaseClient({
      ...publicEnvironment,
      NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
    })).toBeNull();
  });

  it('creates a browser client from public configuration only', () => {
    const client = createBrowserSupabaseClient({
      ...publicEnvironment,
      SUPABASE_SERVICE_ROLE_KEY: 'must-not-be-read-by-browser-adapter',
    });

    expect(client).not.toBeNull();
  });

  it('creates server clients only when their required configuration is complete', async () => {
    expect(await createServerSupabaseClient({})).toBeNull();
    expect(createServiceRoleSupabaseClient(publicEnvironment)).toBeNull();
    expect(await createServerSupabaseClient(publicEnvironment)).not.toBeNull();
    expect(createServiceRoleSupabaseClient({
      ...publicEnvironment,
      SUPABASE_SERVICE_ROLE_KEY: 'server-only-role-key',
    })).not.toBeNull();
  });

  it('creates the published-image client without reading requester cookies', () => {
    expect(createAnonymousSupabaseClient(publicEnvironment)).not.toBeNull();
    expect(cookieStore.getAll).not.toHaveBeenCalled();
  });

  it('clears only the configured project auth chunks with hardened expiry attributes', async () => {
    cookieStore.getAll.mockReturnValue([
      { name: 'sb-example-auth-token.0', value: 'session-chunk' },
      { name: 'sb-other-auth-token.0', value: 'other-project' },
      { name: 'digital-saving-style-locale', value: 'en-GB' },
    ]);

    await expect(clearLocalSupabaseAuthCookies({
      ...publicEnvironment,
      NODE_ENV: 'production',
    })).resolves.toBe(true);

    expect(cookieStore.set).toHaveBeenCalledOnce();
    expect(cookieStore.set).toHaveBeenCalledWith(
      'sb-example-auth-token.0',
      '',
      expect.objectContaining({
        maxAge: 0,
        path: '/',
        sameSite: 'lax',
        httpOnly: true,
        secure: true,
      }),
    );
  });
});
