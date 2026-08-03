import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  AdminAccessDeniedError,
  getAdminAuthorization,
  requireAdmin,
  safeAdminDestination,
} from '@/src/features/admin/auth/require-admin';
import {
  requestAdminMagicLink,
  type MagicLinkClient,
} from '@/src/features/admin/auth/magic-link';
import { completeAdminCallback } from '@/src/features/admin/auth/callback';
import { summarizeAdminContent } from '@/src/features/admin/load-admin-overview';

type UserResult = {
  data: { user: { id: string; email?: string } | null };
  error: null | { message: string };
};

function authClient(
  userResult: UserResult,
  profileResult: { data: { user_id: string } | null; error: null | { message: string } },
) {
  return {
    auth: { getUser: vi.fn().mockResolvedValue(userResult) },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue(profileResult) })),
        })),
      })),
    })),
  };
}

describe('administrator authorization', () => {
  it('classifies a missing session as unauthenticated', async () => {
    const client = authClient(
      { data: { user: null }, error: null },
      { data: null, error: null },
    );

    await expect(getAdminAuthorization(client)).resolves.toEqual({ status: 'unauthenticated' });
    expect(client.from).not.toHaveBeenCalled();
  });

  it('denies an authenticated account absent from the active administrator allowlist', async () => {
    const client = authClient(
      { data: { user: { id: 'user-2', email: 'reader@example.test' } }, error: null },
      { data: null, error: null },
    );

    await expect(getAdminAuthorization(client)).resolves.toEqual({ status: 'denied' });
  });

  it('returns the identity of an active allowlisted administrator', async () => {
    const client = authClient(
      { data: { user: { id: 'admin-1', email: 'admin@example.test' } }, error: null },
      { data: { user_id: 'admin-1' }, error: null },
    );

    await expect(getAdminAuthorization(client)).resolves.toEqual({
      status: 'authorized',
      identity: { userId: 'admin-1', email: 'admin@example.test' },
    });
  });

  it('redirects unauthenticated requests to login with a safe intended route', async () => {
    const redirect = vi.fn((path: string): never => {
      throw new Error(`REDIRECT:${path}`);
    });
    const client = authClient(
      { data: { user: null }, error: null },
      { data: null, error: null },
    );

    await expect(requireAdmin({
      client,
      intendedRoute: '/admin/questions?status=draft',
      redirect,
    })).rejects.toThrow('REDIRECT:/admin/login?next=%2Fadmin%2Fquestions%3Fstatus%3Ddraft');
  });

  it('throws a generic access-denied error before protected content can render', async () => {
    const client = authClient(
      { data: { user: { id: 'user-2', email: 'reader@example.test' } }, error: null },
      { data: null, error: { message: 'row denied' } },
    );

    await expect(requireAdmin({ client })).rejects.toEqual(new AdminAccessDeniedError());
  });

  it('never grants access when Supabase is not configured', async () => {
    const redirect = vi.fn((path: string): never => {
      throw new Error(`REDIRECT:${path}`);
    });

    await expect(requireAdmin({ client: null, redirect })).rejects.toThrow(
      'REDIRECT:/admin/login?reason=unavailable',
    );
  });
});

describe('safe admin destinations', () => {
  it.each([
    ['/admin/dashboard', '/admin/dashboard'],
    ['/admin/profiles/ABAB?tab=en-GB', '/admin/profiles/ABAB?tab=en-GB'],
    ['https://evil.test/admin/dashboard', '/admin/dashboard'],
    ['//evil.test/admin/dashboard', '/admin/dashboard'],
    ['/about', '/admin/dashboard'],
    ['/admin/login', '/admin/dashboard'],
    ['/admin/auth/callback?next=/admin/settings', '/admin/dashboard'],
    [undefined, '/admin/dashboard'],
  ])('maps %s to %s', (candidate, expected) => {
    expect(safeAdminDestination(candidate)).toBe(expected);
  });
});

describe('magic-link requests', () => {
  it('validates the email address before contacting Supabase', async () => {
    const signInWithOtp = vi.fn();
    const client: MagicLinkClient = { auth: { signInWithOtp } };
    const formData = new FormData();
    formData.set('email', 'not-an-email');

    await expect(requestAdminMagicLink(formData, {
      client,
      siteOrigin: 'https://example.test',
    })).resolves.toEqual({
      status: 'error',
      message: 'Enter a valid email address.',
      fieldErrors: { email: ['Enter a valid email address.'] },
    });
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it('disables account creation and sends a callback with a safe intended route', async () => {
    const signInWithOtp = vi.fn().mockResolvedValue({ error: null });
    const formData = new FormData();
    formData.set('email', 'admin@example.test');
    formData.set('next', '/admin/settings?panel=privacy');

    await expect(requestAdminMagicLink(formData, {
      client: { auth: { signInWithOtp } },
      siteOrigin: 'https://example.test',
    })).resolves.toMatchObject({ status: 'sent' });
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: 'admin@example.test',
      options: {
        shouldCreateUser: false,
        emailRedirectTo: 'https://example.test/admin/auth/callback?next=%2Fadmin%2Fsettings%3Fpanel%3Dprivacy',
      },
    });
  });

  it('does not reveal whether the address exists when Supabase rejects the request', async () => {
    const formData = new FormData();
    formData.set('email', 'unknown@example.test');

    await expect(requestAdminMagicLink(formData, {
      client: {
        auth: {
          signInWithOtp: vi.fn().mockResolvedValue({ error: { message: 'User not found' } }),
        },
      },
      siteOrigin: 'https://example.test',
    })).resolves.toEqual({
      status: 'sent',
      message: 'If this address is approved, a sign-in link is on its way.',
      email: 'unknown@example.test',
    });
  });

  it('does not reveal provider network failures through the magic-link response', async () => {
    const formData = new FormData();
    formData.set('email', 'unknown@example.test');

    await expect(requestAdminMagicLink(formData, {
      client: {
        auth: {
          signInWithOtp: vi.fn().mockRejectedValue(new Error('network down')),
        },
      },
      siteOrigin: 'https://example.test',
    })).resolves.toEqual({
      status: 'sent',
      message: 'If this address is approved, a sign-in link is on its way.',
      email: 'unknown@example.test',
    });
  });

  it('returns a developer-safe unavailable state when environment configuration is absent', async () => {
    const formData = new FormData();
    formData.set('email', 'admin@example.test');

    await expect(requestAdminMagicLink(formData, {
      client: null,
      siteOrigin: 'http://localhost:3000',
    })).resolves.toEqual({
      status: 'unavailable',
      message: 'Administrator sign-in is not configured for this environment.',
    });
  });

  it('fails closed when the canonical site origin is unavailable', async () => {
    const signInWithOtp = vi.fn();
    const formData = new FormData();
    formData.set('email', 'admin@example.test');

    await expect(requestAdminMagicLink(formData, {
      client: { auth: { signInWithOtp } },
      siteOrigin: null,
    })).resolves.toEqual({
      status: 'unavailable',
      message: 'Administrator sign-in is not configured for this environment.',
    });
    expect(signInWithOtp).not.toHaveBeenCalled();
  });
});

describe('magic-link callback', () => {
  it('exchanges the code and accepts only an active administrator', async () => {
    const base = authClient(
      { data: { user: { id: 'admin-1', email: 'admin@example.test' } }, error: null },
      { data: { user_id: 'admin-1' }, error: null },
    );
    const client = {
      ...base,
      auth: {
        ...base.auth,
        exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }),
        signOut: vi.fn(),
      },
    };

    await expect(completeAdminCallback(client, 'one-time-code')).resolves.toEqual({
      status: 'authorized',
      identity: { userId: 'admin-1', email: 'admin@example.test' },
    });
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });

  it('signs out a valid Supabase user who is not allowlisted', async () => {
    const base = authClient(
      { data: { user: { id: 'user-2', email: 'reader@example.test' } }, error: null },
      { data: null, error: null },
    );
    const client = {
      ...base,
      auth: {
        ...base.auth,
        exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }),
        signOut: vi.fn().mockResolvedValue({ error: null }),
      },
    };

    await expect(completeAdminCallback(client, 'one-time-code')).resolves.toEqual({
      status: 'denied',
    });
    expect(client.auth.signOut).toHaveBeenCalledOnce();
  });

  it('rejects missing or failed one-time codes without authorizing', async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: { message: 'expired' } });
    const client = {
      ...authClient(
        { data: { user: null }, error: null },
        { data: null, error: null },
      ),
      auth: {
        getUser: vi.fn(),
        exchangeCodeForSession,
        signOut: vi.fn(),
      },
    };

    await expect(completeAdminCallback(client, null)).resolves.toEqual({ status: 'invalid' });
    await expect(completeAdminCallback(client, 'expired-code')).resolves.toEqual({ status: 'invalid' });
    expect(client.auth.getUser).not.toHaveBeenCalled();
  });
});

describe('administrator overview summary', () => {
  it('counts drafts, translation gaps, complete image pairs and published versions', () => {
    expect(summarizeAdminContent({
      profiles: [
        { status: 'published', name_en_gb: 'Collector', tagline_en_gb: 'Tag', description_en_gb: 'Desc', advice_en_gb: 'Advice', image_alt_en_gb: 'Alt', original_image_path: '/1.png', optimized_image_path: '/1.webp' },
        { status: 'draft', name_en_gb: '', tagline_en_gb: 'Tag', description_en_gb: 'Desc', advice_en_gb: 'Advice', image_alt_en_gb: '', original_image_path: '/2.png', optimized_image_path: '' },
      ],
      questions: [
        { status: 'published', text_en_gb: 'Question' },
        { status: 'draft', text_en_gb: '' },
      ],
      followUps: [
        { status: 'draft', prompt_en_gb: 'Prompt', option_a_en_gb: '', option_b_en_gb: 'B' },
      ],
      settings: [
        { status: 'published', test_version: 'v3', question_version: 'v4', scoring_version: 'v2' },
      ],
    })).toEqual({
      completeness: '6 of 45 required records',
      draftCount: 3,
      missingEnglishFields: 4,
      imageCount: 1,
      versions: { test: 'v3', questions: 'v4', scoring: 'v2' },
      source: 'live',
    });
  });
});
