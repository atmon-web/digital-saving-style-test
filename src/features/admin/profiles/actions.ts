'use server';

import { revalidatePath } from 'next/cache';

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

  try {
    const { error } = await client.rpc('publish_saving_profile_version', {
      p_content_version: parsed.data.version,
    });
    if (error) throw new Error('publish rejected');
  } catch {
    return databaseError('Publication failed. The current public profile set was not changed. Ensure this draft version contains all 16 profiles.');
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
  let attached = false;
  let failureMessage = 'The image upload failed. No draft paths were changed.';
  let cleanupFailed = false;

  try {
    const originalUpload = await bucket.upload(originalPath, originalBytes, {
      contentType: image.type,
      upsert: false,
    });
    if (originalUpload.error) {
      failureMessage = 'The original image could not be uploaded.';
      return databaseError(failureMessage);
    }
    written.push(originalPath);

    const optimizedUpload = await bucket.upload(optimizedPath, processed.optimized, {
      contentType: 'image/webp',
      upsert: false,
    });
    if (optimizedUpload.error) {
      failureMessage = 'The optimized image could not be uploaded. No draft paths were changed.';
      throw new Error('optimized upload rejected');
    }
    written.push(optimizedPath);

    const { error } = await client.rpc('set_saving_profile_draft_images', {
      p_code: code,
      p_content_version: version,
      p_original_image_path: originalPath,
      p_optimized_image_path: optimizedPath,
    });
    if (error) {
      failureMessage = 'The uploaded image could not be attached to the draft.';
      throw new Error('draft image RPC rejected');
    }
    attached = true;
  } catch {
    if (failureMessage === 'The image upload failed. No draft paths were changed.') {
      failureMessage = written.length === 2
        ? 'The uploaded image could not be attached to the draft.'
        : 'The optimized image could not be uploaded. No draft paths were changed.';
    }
  } finally {
    if (!attached && written.length > 0) {
      try {
        const cleanup = await bucket.remove(written);
        cleanupFailed = Boolean(cleanup.error);
      } catch {
        cleanupFailed = true;
      }
    }
  }

  if (!attached) {
    return databaseError(cleanupFailed
      ? `${failureMessage} Automatic cleanup also failed; manual cleanup may be required.`
      : failureMessage);
  }

  dependencies.revalidate(`/admin/profiles/${code}`);
  dependencies.revalidate(`/admin/profiles/${code}/preview`);
  return {
    status: 'success',
    message: 'Image uploaded.',
    image: { original: originalPath, optimized: optimizedPath },
  };
}
