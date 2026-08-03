import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const state = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }));

vi.mock('@/src/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({
    from: () => ({ select: async () => ({ data: state.rows, error: null }) }),
  }),
}));
vi.mock('@/src/features/admin/auth/require-admin', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/src/features/admin/auth/require-admin')>();
  return { ...original, requireAdmin: async () => ({ userId: 'admin-1', email: 'admin@example.test' }) };
});
vi.mock('@/src/features/admin/auth/actions', () => ({ logoutAction: async () => undefined }));

import AdminSettingsPage from '@/app/admin/settings/page';

function row(id: string, status: 'draft' | 'published', updatedAt: string, lowerThreshold: number) {
  return {
    id, status, updated_at: updatedAt, stable_key: 'default', test_version: 'v1',
    question_version: 'v1', scoring_version: 'v1', a_threshold: lowerThreshold, b_threshold: 3.21,
    home_title_zh_cn: '标题', home_title_en_gb: 'Title',
    home_description_zh_cn: '说明', home_description_en_gb: 'Description',
    disclaimer_zh_cn: '声明', disclaimer_en_gb: 'Disclaimer',
    result_card_site_name_zh_cn: '结果卡', result_card_site_name_en_gb: 'Result Card',
    dynamic_follow_up_enabled: true, allow_anonymous_results: false,
    maintenance_mode: false, default_language: 'zh-CN',
  };
}

describe('administrator settings row selection', () => {
  beforeEach(() => {
    state.rows = [
      row('draft-id', 'draft', '2026-08-03T10:00:00Z', 2.5),
      row('published-id', 'published', '2026-08-03T10:00:00Z', 2.79),
    ];
  });

  it('selects an exact row identity when draft and published rows share a test version', async () => {
    const markup = renderToString(await AdminSettingsPage({
      searchParams: Promise.resolve({ settingsId: 'published-id' }),
    }));

    expect(markup).toContain('aria-current="page" href="?settingsId=published-id"');
    expect(markup).toContain('href="?settingsId=draft-id"');
  });
});
