import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { servePublishedProfileImage } from '@/src/features/results/published-profile-image';

function proxyDependencies(reference: { optimized_image_path?: string; original_image_path?: string } | null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: reference, error: null });
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const download = vi.fn().mockResolvedValue({
    data: new Blob([new Uint8Array([1, 2])], { type: 'image/webp' }), error: null,
  });
  const client = {
    from: vi.fn(() => ({ select })),
    storage: { from: vi.fn(() => ({ download })) },
  };
  const createAnonymousClient = vi.fn().mockReturnValue(client);
  return { createAnonymousClient, client, select, eq, maybeSingle, download };
}

describe('published profile image delivery', () => {
  it('uses an anonymous-only client, verifies the exact published optimized reference, then enables public caching', async () => {
    const deps = proxyDependencies({ optimized_image_path: 'optimized/AAAA/release.webp' });
    const request = new Request('https://example.test/profile-images/optimized/AAAA/release.webp', {
      headers: { cookie: 'sb-project-auth-token=admin-session' },
    });

    const response = await servePublishedProfileImage(request, ['optimized', 'AAAA', 'release.webp'], deps);

    expect(deps.createAnonymousClient).toHaveBeenCalledWith();
    expect(deps.client.from).toHaveBeenCalledWith('published_saving_profiles');
    expect(deps.select).toHaveBeenCalledWith('optimized_image_path');
    expect(deps.eq).toHaveBeenCalledWith('optimized_image_path', 'optimized/AAAA/release.webp');
    expect(deps.download).toHaveBeenCalledWith('optimized/AAAA/release.webp');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toMatch(/^public,/);
  });

  it('serves an original only when its exact path is publicly referenced', async () => {
    const deps = proxyDependencies({ original_image_path: 'original/AAAA/release.jpg' });

    const response = await servePublishedProfileImage(
      new Request('https://example.test/profile-images/original/AAAA/release.jpg'),
      ['original', 'AAAA', 'release.jpg'],
      deps,
    );

    expect(deps.eq).toHaveBeenCalledWith('original_image_path', 'original/AAAA/release.jpg');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
  });

  it('serves an exactly referenced original WebP while retaining published-only checks', async () => {
    const deps = proxyDependencies({ original_image_path: 'original/AAAA/release.webp' });

    const response = await servePublishedProfileImage(
      new Request('https://example.test/profile-images/original/AAAA/release.webp'),
      ['original', 'AAAA', 'release.webp'],
      deps,
    );

    expect(deps.eq).toHaveBeenCalledWith('original_image_path', 'original/AAAA/release.webp');
    expect(deps.download).toHaveBeenCalledWith('original/AAAA/release.webp');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/webp');
  });

  it('denies an unreferenced original WebP without attempting storage download', async () => {
    const deps = proxyDependencies(null);

    const response = await servePublishedProfileImage(
      new Request('https://example.test/profile-images/original/AAAA/draft.webp'),
      ['original', 'AAAA', 'draft.webp'],
      deps,
    );

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(deps.download).not.toHaveBeenCalled();
  });

  it('returns an uncached 404 for a draft-only object even when the requester sends admin cookies', async () => {
    const deps = proxyDependencies(null);
    const request = new Request('https://example.test/profile-images/optimized/AAAA/draft.webp', {
      headers: { cookie: 'sb-project-auth-token=admin-session' },
    });

    const response = await servePublishedProfileImage(request, ['optimized', 'AAAA', 'draft.webp'], deps);

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(deps.download).not.toHaveBeenCalled();
  });
});
