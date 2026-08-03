import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { profiles } from '@/src/content/seed/profiles';
import {
  loadAdminProfiles,
  loadPublishedTestVersion,
  type AdminProfilesClient,
} from '@/src/features/admin/profiles/queries';

function row(index: number, version: string, status: 'draft' | 'published', updatedAt: string) {
  const profile = profiles[index];
  return {
    id: `${version}-${profile.code}`,
    code: profile.code,
    content_version: version,
    status,
    sort_order: profile.sortOrder,
    name_zh_cn: profile.name.zhCN,
    name_en_gb: profile.name.enGB,
    tagline_zh_cn: profile.tagline.zhCN,
    tagline_en_gb: profile.tagline.enGB,
    description_zh_cn: profile.description.zhCN,
    description_en_gb: profile.description.enGB,
    strengths_zh_cn: profile.strengths.zhCN,
    strengths_en_gb: profile.strengths.enGB,
    challenges_zh_cn: profile.challenges.zhCN,
    challenges_en_gb: profile.challenges.enGB,
    advice_zh_cn: profile.advice.zhCN,
    advice_en_gb: profile.advice.enGB,
    image_alt_zh_cn: profile.image.alt.zhCN,
    image_alt_en_gb: profile.image.alt.enGB,
    original_image_path: profile.image.original,
    optimized_image_path: profile.image.optimized,
    updated_at: updatedAt,
  };
}

function client(profileRows: unknown[], settingsRows: unknown[] = [{ test_version: 'v1' }]): AdminProfilesClient {
  return {
    from: vi.fn((table: string) => ({
      select: vi.fn().mockResolvedValue({
        data: table === 'saving_profiles' ? profileRows : settingsRows,
        error: null,
      }),
    })),
    storage: { from: vi.fn(() => ({ createSignedUrl: vi.fn() })) },
  };
}

describe('administrator profile version queries', () => {
  it('selects one complete draft version and never mixes a newer partial version into it', async () => {
    const v1 = profiles.map((_, index) => row(index, 'v1', 'published', '2026-08-01T00:00:00Z'));
    const v2 = profiles.map((_, index) => row(index, 'v2', 'draft', '2026-08-02T00:00:00Z'));
    const partialV3 = [row(0, 'v3', 'draft', '2026-08-03T00:00:00Z')];

    const result = await loadAdminProfiles(client([...v1, ...v2, ...partialV3]));

    expect(result.status).toBe('ready');
    expect(result.selectedVersion).toBe('v2');
    expect(result.availableVersions).toEqual(['v2', 'v1']);
    expect(result.records).toHaveLength(16);
    expect(new Set(result.records.map((record) => record.profile.version))).toEqual(new Set(['v2']));
  });

  it('honours an explicit complete version selection', async () => {
    const v1 = profiles.map((_, index) => row(index, 'v1', 'published', '2026-08-01T00:00:00Z'));
    const v2 = profiles.map((_, index) => row(index, 'v2', 'draft', '2026-08-02T00:00:00Z'));

    const result = await loadAdminProfiles(client([...v1, ...v2]), 'v1');

    expect(result.selectedVersion).toBe('v1');
    expect(result.records.every((record) => record.status === 'published')).toBe(true);
  });

  it('reads the current published settings test version for draft compatibility', async () => {
    await expect(loadPublishedTestVersion(client([], [{ test_version: 'release-2026-08' }]))).resolves.toBe('release-2026-08');
  });
});
