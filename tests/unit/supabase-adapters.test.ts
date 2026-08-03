import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    getAll: () => [],
    set: () => undefined,
  }),
}));

import { createBrowserSupabaseClient } from '@/src/lib/supabase/browser';
import {
  createServerSupabaseClient,
  createServiceRoleSupabaseClient,
} from '@/src/lib/supabase/server';

const publicEnvironment = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'public-anon-key',
};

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
});
