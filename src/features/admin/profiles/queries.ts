import 'server-only';

import { profiles as seedProfiles } from '@/src/content/seed/profiles';
import { RESULT_CODES } from '@/src/domain/profile-mapping';
import { resultCodeSchema, type ResultCode, type SavingProfile } from '@/src/domain/types';

type ProfileStatus = 'draft' | 'published' | 'archived';

interface ProfileRow {
  id: string;
  code: string;
  content_version: string;
  status: ProfileStatus;
  sort_order: number;
  name_zh_cn: string;
  name_en_gb: string;
  tagline_zh_cn: string;
  tagline_en_gb: string;
  description_zh_cn: string;
  description_en_gb: string;
  strengths_zh_cn: string[];
  strengths_en_gb: string[];
  challenges_zh_cn: string[];
  challenges_en_gb: string[];
  advice_zh_cn: string;
  advice_en_gb: string;
  image_alt_zh_cn: string;
  image_alt_en_gb: string;
  original_image_path: string;
  optimized_image_path: string;
  updated_at: string;
}

interface QueryResponse { data: unknown; error: unknown }

export interface AdminProfilesClient {
  from(table: string): {
    select(columns: string): PromiseLike<QueryResponse>;
  };
  storage: {
    from(bucket: string): {
      createSignedUrl(path: string, expiresIn: number): Promise<{
        data: { signedUrl: string } | null;
        error: unknown;
      }>;
    };
  };
}

export interface AdminProfileRecord {
  id: string | null;
  profile: SavingProfile;
  status: 'draft' | 'published' | 'missing';
  updatedAt: string | null;
  previewImageUrl: string;
  previewOriginalUrl: string;
}

export interface AdminProfilesResult {
  status: 'ready' | 'unavailable' | 'error';
  records: AdminProfileRecord[];
  message?: string;
}

function isProfileRow(value: unknown): value is ProfileRow {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<ProfileRow>;
  return resultCodeSchema.safeParse(row.code).success
    && typeof row.id === 'string'
    && typeof row.content_version === 'string'
    && ['draft', 'published', 'archived'].includes(String(row.status))
    && typeof row.sort_order === 'number'
    && typeof row.updated_at === 'string';
}

function rowProfile(row: ProfileRow): SavingProfile {
  return {
    code: row.code as ResultCode,
    name: { zhCN: row.name_zh_cn, enGB: row.name_en_gb },
    tagline: { zhCN: row.tagline_zh_cn, enGB: row.tagline_en_gb },
    description: { zhCN: row.description_zh_cn, enGB: row.description_en_gb },
    strengths: { zhCN: row.strengths_zh_cn, enGB: row.strengths_en_gb },
    challenges: { zhCN: row.challenges_zh_cn, enGB: row.challenges_en_gb },
    advice: { zhCN: row.advice_zh_cn, enGB: row.advice_en_gb },
    image: {
      alt: { zhCN: row.image_alt_zh_cn, enGB: row.image_alt_en_gb },
      original: row.original_image_path,
      optimized: row.optimized_image_path,
    },
    published: row.status === 'published',
    sortOrder: row.sort_order,
    version: row.content_version,
  };
}

async function imageUrl(
  client: AdminProfilesClient,
  path: string,
): Promise<string> {
  if (path.startsWith('/')) return path;
  const { data, error } = await client.storage.from('profile-images').createSignedUrl(path, 900);
  return error || !data?.signedUrl ? '' : data.signedUrl;
}

function newestFirst(left: ProfileRow, right: ProfileRow): number {
  return Date.parse(right.updated_at) - Date.parse(left.updated_at);
}

export async function loadAdminProfiles(
  client: AdminProfilesClient | null,
): Promise<AdminProfilesResult> {
  if (!client) {
    return {
      status: 'unavailable',
      records: [],
      message: 'Profile management is not configured for this environment.',
    };
  }

  const response = await client.from('saving_profiles').select('*');
  if (response.error || !Array.isArray(response.data) || !response.data.every(isProfileRow)) {
    return {
      status: 'error',
      records: [],
      message: 'Profiles could not be loaded. No changes can be made right now.',
    };
  }

  const rows = response.data as ProfileRow[];
  const records = await Promise.all(RESULT_CODES.map(async (code, index) => {
    const candidates = rows.filter((row) => row.code === code && row.status !== 'archived');
    const row = candidates.filter((candidate) => candidate.status === 'draft').sort(newestFirst)[0]
      ?? candidates.filter((candidate) => candidate.status === 'published').sort(newestFirst)[0];
    if (!row) {
      const profile = seedProfiles[index];
      return {
        id: null,
        profile: { ...profile, published: false },
        status: 'missing' as const,
        updatedAt: null,
        previewImageUrl: profile.image.optimized,
        previewOriginalUrl: profile.image.original,
      };
    }
    const profile = rowProfile(row);
    const [previewImageUrl, previewOriginalUrl] = await Promise.all([
      imageUrl(client, profile.image.optimized),
      imageUrl(client, profile.image.original),
    ]);
    return {
      id: row.id,
      profile,
      status: row.status as 'draft' | 'published',
      updatedAt: row.updated_at,
      previewImageUrl,
      previewOriginalUrl,
    };
  }));
  return { status: 'ready', records };
}

export async function loadAdminProfile(
  client: AdminProfilesClient | null,
  code: string,
  version?: string,
): Promise<AdminProfileRecord | null> {
  const parsedCode = resultCodeSchema.safeParse(code);
  if (!parsedCode.success) return null;
  const loaded = await loadAdminProfiles(client);
  if (loaded.status !== 'ready') return null;
  const selected = loaded.records.find((record) => record.profile.code === parsedCode.data) ?? null;
  if (!selected || !version || selected.profile.version === version) return selected;

  if (!client) return null;
  const response = await client.from('saving_profiles').select('*');
  if (response.error || !Array.isArray(response.data)) return null;
  const row = response.data.filter(isProfileRow).find((candidate) => (
    candidate.code === parsedCode.data
    && candidate.content_version === version
    && candidate.status === 'draft'
  ));
  if (!row) return null;
  const profile = rowProfile(row);
  const [previewImageUrl, previewOriginalUrl] = await Promise.all([
    imageUrl(client, profile.image.optimized),
    imageUrl(client, profile.image.original),
  ]);
  return {
    id: row.id,
    profile,
    status: 'draft',
    updatedAt: row.updated_at,
    previewImageUrl,
    previewOriginalUrl,
  };
}
