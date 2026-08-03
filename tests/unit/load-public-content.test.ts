import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  getBundle: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/src/lib/supabase/server', () => ({
  createServerSupabaseClient: state.createServerClient,
}));
vi.mock('@/src/content/repository', () => ({
  createContentRepository: vi.fn((client) => ({
    client,
    getBundle: state.getBundle,
  })),
}));

import { createContentRepository } from '@/src/content/repository';
import { loadPublicContent } from '@/src/content/load-public-content';

describe('public content loader', () => {
  beforeEach(() => {
    state.createServerClient.mockReset();
    state.getBundle.mockReset();
    vi.mocked(createContentRepository).mockClear();
  });

  it('uses the local seed bundle when local-only mode is enabled', async () => {
    const bundle = { source: 'seed' };
    state.getBundle.mockResolvedValue(bundle);

    await expect(loadPublicContent('zh-CN', { LOCAL_CONTENT_ONLY: '1' }))
      .resolves.toBe(bundle);

    expect(state.createServerClient).not.toHaveBeenCalled();
    expect(createContentRepository).toHaveBeenCalledWith(null);
    expect(state.getBundle).toHaveBeenCalledWith('zh-CN');
  });
});
