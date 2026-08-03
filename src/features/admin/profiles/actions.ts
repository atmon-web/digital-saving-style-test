'use server';

import { revalidatePath } from 'next/cache';

import { RESULT_CODES } from '@/src/domain/profile-mapping';
import {
  requireAdmin,
  type AdminAuthClient,
  type AdminIdentity,
} from '@/src/features/admin/auth/require-admin';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

import {
  MAX_PROFILE_IMAGE_BYTES,
  MAX_PROFILE_IMAGE_PIXELS,
  MAX_PROFILE_IMAGE_SIDE,
  MIN_PROFILE_IMAGE_SIDE,
  profileDraftInputSchema,
  profileUploadInputSchema,
  profileVersionInputSchema,
} from './profile-schema';

export type ProfileActionState = {
  status: 'idle' | 'success' | 'invalid' | 'error' | 'unavailable';
  message: string;
  fieldErrors?: Record<string, string[]>;
  image?: { original: string; optimized: string };
};

type RpcResult = { data: unknown; error: unknown };
type UploadResult = { error: unknown };

interface ProfileStorageBucket {
  upload(path: string, body: Uint8Array, options: {
    contentType: string;
    upsert: false;
  }): Promise<UploadResult>;
  remove(paths: string[]): Promise<UploadResult>;
}

export interface ProfileActionClient {
  rpc(name: string, args: Record<string, unknown>): Promise<RpcResult>;
  from(table: string): { select(columns: string): unknown };
  storage: { from(bucket: string): ProfileStorageBucket };
}

export interface ProcessedProfileImage {
  format: 'png' | 'jpeg' | 'webp';
  width: number;
  height: number;
  optimized: Uint8Array;
}

export interface ProfileActionDependencies {
  createClient(): Promise<ProfileActionClient | null>;
  authorize(client: ProfileActionClient | null, intendedRoute: string): Promise<AdminIdentity>;
  processImage(bytes: Uint8Array, declaredType: string): Promise<ProcessedProfileImage>;
  now(): Date;
  randomId(): string;
  revalidate(path: string, type?: 'page' | 'layout'): void;
}

function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function formTextList(formData: FormData, name: string): string[] {
  return formData.getAll(name).filter((value): value is string => typeof value === 'string');
}

async function defaultProcessImage(
  bytes: Uint8Array,
  declaredType: string,
): Promise<ProcessedProfileImage> {
  const sharp = (await import('sharp')).default;
  const image = sharp(bytes, { failOn: 'warning', limitInputPixels: MAX_PROFILE_IMAGE_PIXELS });
  const metadata = await image.metadata();
  const format = metadata.format;
  const declaredFormat = declaredType === 'image/jpeg' ? 'jpeg' : declaredType.replace('image/', '');
  if (
    (format !== 'png' && format !== 'jpeg' && format !== 'webp')
    || format !== declaredFormat
    || !metadata.width
    || !metadata.height
    || metadata.width < MIN_PROFILE_IMAGE_SIDE
    || metadata.height < MIN_PROFILE_IMAGE_SIDE
    || metadata.width > MAX_PROFILE_IMAGE_SIDE
    || metadata.height > MAX_PROFILE_IMAGE_SIDE
    || metadata.width * metadata.height > MAX_PROFILE_IMAGE_PIXELS
  ) {
    throw new Error('The file contents do not match a supported image type.');
  }
  const optimized = await image
    .rotate()
    .resize({ width: 1_600, height: 1_600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  return {
    format,
    width: metadata.width,
    height: metadata.height,
    optimized: new Uint8Array(optimized),
  };
}

const defaultDependencies: ProfileActionDependencies = {
  createClient: async () => createServerSupabaseClient() as Promise<ProfileActionClient | null>,
  authorize: async (client, intendedRoute) => requireAdmin({
    client: client as unknown as AdminAuthClient | null,
    intendedRoute,
  }),
  processImage: defaultProcessImage,
  now: () => new Date(),
  randomId: () => crypto.randomUUID(),
  revalidate: revalidatePath,
};

function unavailableState(): ProfileActionState {
  return {
    status: 'unavailable',
    message: 'Profile management is not configured for this environment.',
  };
}

function databaseError(message: string): ProfileActionState {
  return { status: 'error', message };
}

type QueryResult<T> = { data: T; error: unknown };

interface FilterQuery {
  eq(column: string, value: string): FilterQuery;
  maybeSingle(): PromiseLike<QueryResult<Record<string, unknown> | null>>;
}

interface RowsQuery extends PromiseLike<QueryResult<Record<string, unknown>[] | null>> {
  eq(column: string, value: string): RowsQuery;
  in(column: string, values: string[]): RowsQuery;
}

interface PublicationTarget {
  id: string;
  code: string;
}

async function reconcileDraftImagePaths(
  client: ProfileActionClient,
  code: string,
  version: string,
  originalPath: string,
  optimizedPath: string,
): Promise<boolean> {
  try {
    const query = client
      .from('saving_profiles')
      .select('original_image_path, optimized_image_path') as FilterQuery;
    const response = await query
      .eq('code', code)
      .eq('content_version', version)
      .eq('status', 'draft')
      .maybeSingle();
    return !response.error
      && response.data?.original_image_path === originalPath
      && response.data?.optimized_image_path === optimizedPath;
  } catch {
    return false;
  }
}

function publicationTargets(
  rows: Record<string, unknown>[] | null,
  version: string,
  status: 'draft' | 'published',
): PublicationTarget[] | null {
  if (!rows || rows.length !== RESULT_CODES.length) return null;
  const ids = new Set<string>();
  const codes = new Set<string>();
  const targets: PublicationTarget[] = [];
  for (const row of rows) {
    if (
      typeof row.id !== 'string'
      || typeof row.code !== 'string'
      || row.content_version !== version
      || row.status !== status
      || !RESULT_CODES.includes(row.code as (typeof RESULT_CODES)[number])
    ) return null;
    ids.add(row.id);
    codes.add(row.code);
    targets.push({ id: row.id, code: row.code });
  }
  return ids.size === RESULT_CODES.length
    && codes.size === RESULT_CODES.length
    && RESULT_CODES.every((code) => codes.has(code))
    ? targets
    : null;
}

async function capturePublicationTargets(
  client: ProfileActionClient,
  version: string,
): Promise<PublicationTarget[] | null> {
  try {
    const query = client.from('saving_profiles')
      .select('id, code, content_version, status') as RowsQuery;
    const response = await query.eq('content_version', version).eq('status', 'draft');
    if (response.error) return null;
    return publicationTargets(response.data, version, 'draft');
  } catch {
    return null;
  }
}

async function reconcilePublishedTargets(
  client: ProfileActionClient,
  version: string,
  targets: PublicationTarget[],
): Promise<boolean> {
  try {
    const query = client.from('saving_profiles')
      .select('id, code, content_version, status') as RowsQuery;
    const [profileResponse, settingsResponse] = await Promise.all([
      query.in('id', targets.map((target) => target.id)),
      client.from('published_test_settings').select('test_version') as PromiseLike<
        QueryResult<Record<string, unknown>[] | null>
      >,
    ]);
    if (profileResponse.error || settingsResponse.error) return false;
    const settings = settingsResponse.data;
    const published = publicationTargets(profileResponse.data, version, 'published');
    if (!published || !settings || settings.length !== 1 || settings[0].test_version !== version) {
      return false;
    }
    const expected = new Map(targets.map((target) => [target.id, target.code]));
    return published.every((target) => expected.get(target.id) === target.code);
  } catch {
    return false;
  }
}

async function cleanupUploadedPaths(
  bucket: ProfileStorageBucket,
  paths: string[],
): Promise<boolean> {
  if (paths.length === 0) return true;
  try {
    const cleanup = await bucket.remove(paths);
    return !cleanup.error;
  } catch {
    return false;
  }
}

export async function saveProfileDraft(
  _previousState: ProfileActionState | null,
  formData: FormData,
  dependencies: ProfileActionDependencies = defaultDependencies,
): Promise<ProfileActionState> {
  const client = await dependencies.createClient();
  await dependencies.authorize(client, `/admin/profiles/${formText(formData, 'code')}`);
  if (!client) return unavailableState();

  const parsed = profileDraftInputSchema.safeParse({
    code: formText(formData, 'code'),
    version: formText(formData, 'version'),
    sortOrder: formText(formData, 'sortOrder'),
    nameZhCN: formText(formData, 'nameZhCN'),
    nameEnGB: formText(formData, 'nameEnGB'),
    taglineZhCN: formText(formData, 'taglineZhCN'),
    taglineEnGB: formText(formData, 'taglineEnGB'),
    descriptionZhCN: formText(formData, 'descriptionZhCN'),
    descriptionEnGB: formText(formData, 'descriptionEnGB'),
    strengthsZhCN: formTextList(formData, 'strengthsZhCN'),
    strengthsEnGB: formTextList(formData, 'strengthsEnGB'),
    challengesZhCN: formTextList(formData, 'challengesZhCN'),
    challengesEnGB: formTextList(formData, 'challengesEnGB'),
    adviceZhCN: formText(formData, 'adviceZhCN'),
    adviceEnGB: formText(formData, 'adviceEnGB'),
    imageAltZhCN: formText(formData, 'imageAltZhCN'),
    imageAltEnGB: formText(formData, 'imageAltEnGB'),
    originalImagePath: formText(formData, 'originalImagePath'),
    optimizedImagePath: formText(formData, 'optimizedImagePath'),
  });
  if (!parsed.success) {
    return {
      status: 'invalid',
      message: 'Review the highlighted profile fields.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const profile = parsed.data;
  try {
    const { error } = await client.rpc('save_saving_profile_draft', {
      p_code: profile.code,
      p_content_version: profile.version,
      p_sort_order: profile.sortOrder,
      p_name_zh_cn: profile.nameZhCN,
      p_name_en_gb: profile.nameEnGB,
      p_tagline_zh_cn: profile.taglineZhCN,
      p_tagline_en_gb: profile.taglineEnGB,
      p_description_zh_cn: profile.descriptionZhCN,
      p_description_en_gb: profile.descriptionEnGB,
      p_strengths_zh_cn: profile.strengthsZhCN,
      p_strengths_en_gb: profile.strengthsEnGB,
      p_challenges_zh_cn: profile.challengesZhCN,
      p_challenges_en_gb: profile.challengesEnGB,
      p_advice_zh_cn: profile.adviceZhCN,
      p_advice_en_gb: profile.adviceEnGB,
      p_image_alt_zh_cn: profile.imageAltZhCN,
      p_image_alt_en_gb: profile.imageAltEnGB,
      p_original_image_path: profile.originalImagePath,
      p_optimized_image_path: profile.optimizedImagePath,
    });
    if (error) return databaseError('The draft could not be saved. Your edits remain in the form.');
  } catch {
    return databaseError('The draft could not be saved. Your edits remain in the form.');
  }

  dependencies.revalidate('/admin/profiles');
  dependencies.revalidate(`/admin/profiles/${profile.code}`);
  dependencies.revalidate(`/admin/profiles/${profile.code}/preview`);
  return { status: 'success', message: `Draft ${profile.version} saved.` };
}

export async function publishProfile(
  _previousState: ProfileActionState | null,
  formData: FormData,
  dependencies: ProfileActionDependencies = defaultDependencies,
): Promise<ProfileActionState> {
  const client = await dependencies.createClient();
  await dependencies.authorize(client, `/admin/profiles/${formText(formData, 'code')}`);
  if (!client) return unavailableState();

  const parsed = profileVersionInputSchema.safeParse({
    code: formText(formData, 'code'),
    version: formText(formData, 'version'),
  });
  if (!parsed.success || formText(formData, 'acknowledgeCompleteVersion') !== 'true') {
    return {
      status: 'invalid',
      message: 'Confirm the complete profile version publication warning.',
    };
  }

  const targets = await capturePublicationTargets(client, parsed.data.version);
  if (!targets) {
    return databaseError('A complete 16-profile draft could not be confirmed. Reload the profile list before publishing.');
  }

  try {
    const { error } = await client.rpc('publish_saving_profile_version', {
      p_content_version: parsed.data.version,
    });
    if (error) {
      return databaseError('Publication failed. The current public profile set was not changed. Ensure this draft version contains all 16 profiles.');
    }
  } catch {
    const reconciled = await reconcilePublishedTargets(client, parsed.data.version, targets);
    if (!reconciled) {
      return databaseError('The publication outcome is unknown. Reload the profile list to confirm the current public version before retrying.');
    }
  }

  dependencies.revalidate('/');
  dependencies.revalidate('/result/[resultCode]', 'page');
  dependencies.revalidate('/admin/profiles');
  return {
    status: 'success',
    message: `All 16 profiles in ${parsed.data.version} are now public.`,
  };
}

export async function uploadProfileImage(
  _previousState: ProfileActionState | null,
  formData: FormData,
  dependencies: ProfileActionDependencies = defaultDependencies,
): Promise<ProfileActionState> {
  const client = await dependencies.createClient();
  await dependencies.authorize(client, `/admin/profiles/${formText(formData, 'code')}`);
  if (!client) return unavailableState();

  const parsed = profileUploadInputSchema.safeParse({
    code: formText(formData, 'code'),
    version: formText(formData, 'version'),
    image: formData.get('image'),
  });
  if (!parsed.success) return { status: 'invalid', message: 'Choose a valid profile image.' };

  const { code, version, image } = parsed.data;
  const acceptedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!acceptedTypes.includes(image.type)) {
    return { status: 'invalid', message: 'Use a PNG, JPEG or WebP image.' };
  }
  if (image.size < 1 || image.size > MAX_PROFILE_IMAGE_BYTES) {
    return { status: 'invalid', message: 'Images must be no larger than 10MB.' };
  }

  let originalBytes: Uint8Array;
  let processed: ProcessedProfileImage;
  try {
    originalBytes = new Uint8Array(await image.arrayBuffer());
    processed = await dependencies.processImage(originalBytes, image.type);
  } catch {
    return { status: 'invalid', message: 'The file is not a valid PNG, JPEG or WebP image.' };
  }
  if (
    processed.width < MIN_PROFILE_IMAGE_SIDE
    || processed.height < MIN_PROFILE_IMAGE_SIDE
    || processed.width > MAX_PROFILE_IMAGE_SIDE
    || processed.height > MAX_PROFILE_IMAGE_SIDE
    || processed.width * processed.height > MAX_PROFILE_IMAGE_PIXELS
  ) {
    return {
      status: 'invalid',
      message: 'Image dimensions must be between 256 and 8,000 pixels per side and at most 40 megapixels.',
    };
  }

  const extension = processed.format === 'jpeg' ? 'jpg' : processed.format;
  const stamp = dependencies.now().toISOString().replace(/[-:.]/g, '');
  const basename = `${stamp}-${dependencies.randomId()}`;
  const originalPath = `original/${code}/${basename}.${extension}`;
  const optimizedPath = `optimized/${code}/${basename}.webp`;
  const bucket = client.storage.from('profile-images');
  const written: string[] = [];
  let originalUpload: UploadResult;
  try {
    originalUpload = await bucket.upload(originalPath, originalBytes, {
      contentType: image.type,
      upsert: false,
    });
  } catch {
    return databaseError('The original image upload outcome is unknown. Reload before retrying.');
  }
  if (originalUpload.error) return databaseError('The original image could not be uploaded.');
  written.push(originalPath);

  let optimizedUpload: UploadResult;
  try {
    optimizedUpload = await bucket.upload(optimizedPath, processed.optimized, {
      contentType: 'image/webp',
      upsert: false,
    });
  } catch {
    const cleaned = await cleanupUploadedPaths(bucket, written);
    return databaseError(cleaned
      ? 'The optimized image could not be uploaded. No draft paths were changed.'
      : 'The optimized image could not be uploaded. Automatic cleanup also failed; manual cleanup may be required.');
  }
  if (optimizedUpload.error) {
    const cleaned = await cleanupUploadedPaths(bucket, written);
    return databaseError(cleaned
      ? 'The optimized image could not be uploaded. No draft paths were changed.'
      : 'The optimized image could not be uploaded. Automatic cleanup also failed; manual cleanup may be required.');
  }
  written.push(optimizedPath);

  try {
    const { error } = await client.rpc('set_saving_profile_draft_images', {
      p_code: code,
      p_content_version: version,
      p_original_image_path: originalPath,
      p_optimized_image_path: optimizedPath,
    });
    if (error) {
      const cleaned = await cleanupUploadedPaths(bucket, written);
      return databaseError(cleaned
        ? 'The uploaded image could not be attached to the draft.'
        : 'The uploaded image could not be attached to the draft. Automatic cleanup also failed; manual cleanup may be required.');
    }
  } catch {
    const attached = await reconcileDraftImagePaths(
      client, code, version, originalPath, optimizedPath,
    );
    if (!attached) {
      return databaseError('The image attachment outcome is unknown. The uploaded assets were retained for safe cleanup or retry. Reload the draft before continuing.');
    }
  }

  dependencies.revalidate(`/admin/profiles/${code}`);
  dependencies.revalidate(`/admin/profiles/${code}/preview`);
  return {
    status: 'success',
    message: 'Image uploaded.',
    image: { original: originalPath, optimized: optimizedPath },
  };
}
