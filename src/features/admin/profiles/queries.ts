import 'server-only';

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
  selectedVersion?: string;
  availableVersions?: string[];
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

interface CompleteProfileVersion {
  version: string;
  status: 'draft' | 'published';
  rows: ProfileRow[];
  updatedAt: number;
}

function completeVersions(rows: ProfileRow[]): CompleteProfileVersion[] {
  const grouped = new Map<string, ProfileRow[]>();
  for (const row of rows.filter((candidate) => candidate.status !== 'archived')) {
    const key = `${row.status}:${row.content_version}`;
    grouped.set(key, [...(grouped.get(key) ?? []), row]);
  }
  return [...grouped.values()].flatMap((versionRows) => {
    const codes = new Set(versionRows.map((row) => row.code));
    const orders = new Set(versionRows.map((row) => row.sort_order));
    if (
      versionRows.length !== RESULT_CODES.length
      || codes.size !== RESULT_CODES.length
      || orders.size !== RESULT_CODES.length
      || RESULT_CODES.some((code) => !codes.has(code))
    ) return [];
    return [{
      version: versionRows[0].content_version,
      status: versionRows[0].status as 'draft' | 'published',
      rows: [...versionRows].sort((left, right) => left.sort_order - right.sort_order),
      updatedAt: Math.max(...versionRows.map((row) => Date.parse(row.updated_at))),
    }];
  }).sort((left, right) => {
    if (left.status !== right.status) return left.status === 'draft' ? -1 : 1;
    return right.updatedAt - left.updatedAt;
  });
}

export async function loadAdminProfiles(
  client: AdminProfilesClient | null,
  requestedVersion?: string,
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

  const versions = completeVersions(response.data as ProfileRow[]);
  const selected = (requestedVersion
    ? versions.find((candidate) => candidate.version === requestedVersion)
    : undefined) ?? versions[0];
  if (!selected) {
    return {
      status: 'error',
      records: [],
      message: 'No complete 16-profile draft or published version is available.',
    };
  }

  const records = await Promise.all(selected.rows.map(async (row) => {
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
  return {
    status: 'ready',
    records,
    selectedVersion: selected.version,
    availableVersions: [...new Set(versions.map((version) => version.version))],
  };
}

export async function loadAdminProfile(
  client: AdminProfilesClient | null,
  code: string,
  version?: string,
): Promise<AdminProfileRecord | null> {
  const parsedCode = resultCodeSchema.safeParse(code);
  if (!parsedCode.success) return null;
  const loaded = await loadAdminProfiles(client, version);
  if (loaded.status !== 'ready') return null;
  const selected = loaded.records.find((record) => record.profile.code === parsedCode.data) ?? null;
  return selected;
}

export async function loadPublishedTestVersion(
  client: AdminProfilesClient | null,
): Promise<string | null> {
  if (!client) return null;
  const response = await client.from('published_test_settings').select('test_version');
  if (response.error || !Array.isArray(response.data) || response.data.length !== 1) return null;
  const value = (response.data[0] as { test_version?: unknown }).test_version;
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}
