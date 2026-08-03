import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AdminAuthClient } from '@/src/features/admin/auth/require-admin';

vi.mock('server-only', () => ({}));

const state = vi.hoisted(() => ({
  client: null as AdminAuthClient | null,
}));

vi.mock('@/src/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => state.client,
}));

vi.mock('next/navigation', () => ({
  redirect: (destination: string): never => {
    throw new Error(`REDIRECT:${destination}`);
  },
}));

import AdminIndexPage from '@/app/admin/page';

function authClient(options: {
  user: { id: string; email?: string } | null;
  profile: { user_id: string } | null;
  userError?: unknown;
  profileError?: unknown;
}): AdminAuthClient {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: options.user },
        error: options.userError ?? null,
      }),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: options.profile,
              error: options.profileError ?? null,
            }),
          })),
        })),
      })),
    })),
  };
}

describe('/admin identity redirect', () => {
  beforeEach(() => {
    state.client = null;
  });

  it('redirects an active allowlisted administrator to the dashboard', async () => {
    state.client = authClient({
      user: { id: 'admin-1', email: 'admin@example.test' },
      profile: { user_id: 'admin-1' },
    });

    await expect(AdminIndexPage()).rejects.toThrow('REDIRECT:/admin/dashboard');
  });

  it('redirects an unauthenticated visitor to login with a safe dashboard target', async () => {
    state.client = authClient({ user: null, profile: null });

    await expect(AdminIndexPage()).rejects.toThrow(
      'REDIRECT:/admin/login?next=%2Fadmin%2Fdashboard',
    );
  });

  it('redirects a signed-in non-administrator to login without exposing protected content', async () => {
    state.client = authClient({
      user: { id: 'reader-1', email: 'reader@example.test' },
      profile: null,
    });

    await expect(AdminIndexPage()).rejects.toThrow(
      'REDIRECT:/admin/login?next=%2Fadmin%2Fdashboard',
    );
  });

  it('fails closed to the unavailable login state when Supabase is not configured', async () => {
    await expect(AdminIndexPage()).rejects.toThrow(
      'REDIRECT:/admin/login?reason=unavailable',
    );
  });

  it('fails closed to login when the Supabase identity check throws', async () => {
    state.client = authClient({ user: null, profile: null });
    state.client.auth.getUser = vi.fn().mockRejectedValue(new Error('network down'));

    await expect(AdminIndexPage()).rejects.toThrow(
      'REDIRECT:/admin/login?reason=unavailable',
    );
  });
});
