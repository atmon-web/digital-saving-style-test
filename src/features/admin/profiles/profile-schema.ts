import { z } from 'zod';

import { resultCodeSchema } from '@/src/domain/types';

export const MAX_PROFILE_IMAGE_BYTES = 10 * 1024 * 1024;
export const MIN_PROFILE_IMAGE_SIDE = 256;
export const MAX_PROFILE_IMAGE_SIDE = 8_000;
export const MAX_PROFILE_IMAGE_PIXELS = 40_000_000;

const requiredText = z.string().trim().min(1, 'This field is required.');
const requiredList = z.array(requiredText).min(1, 'Add at least one item.');

export const profileDraftInputSchema = z.object({
  code: resultCodeSchema,
  version: z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/),
  sortOrder: z.coerce.number().int().min(1).max(16),
  nameZhCN: requiredText,
  nameEnGB: requiredText,
  taglineZhCN: requiredText,
  taglineEnGB: requiredText,
  descriptionZhCN: requiredText,
  descriptionEnGB: requiredText,
  strengthsZhCN: requiredList,
  strengthsEnGB: requiredList,
  challengesZhCN: requiredList,
  challengesEnGB: requiredList,
  adviceZhCN: requiredText,
  adviceEnGB: requiredText,
  imageAltZhCN: requiredText,
  imageAltEnGB: requiredText,
  originalImagePath: requiredText,
  optimizedImagePath: requiredText,
}).superRefine((profile, context) => {
  const original = new RegExp(`^(?:/images/profiles/original/[0-9]+\\.(?:png|jpg|jpeg|webp)|original/${profile.code}/[a-zA-Z0-9_-]+\\.(?:png|jpg|jpeg|webp))$`);
  const optimized = new RegExp(`^(?:/images/profiles/optimized/[0-9]+\\.webp|optimized/${profile.code}/[a-zA-Z0-9_-]+\\.webp)$`);
  if (!original.test(profile.originalImagePath)) {
    context.addIssue({ code: 'custom', path: ['originalImagePath'], message: 'Invalid original image path.' });
  }
  if (!optimized.test(profile.optimizedImagePath)) {
    context.addIssue({ code: 'custom', path: ['optimizedImagePath'], message: 'Invalid optimized image path.' });
  }
});

export const profileVersionInputSchema = z.object({
  code: resultCodeSchema,
  version: z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/),
});

export const profileUploadInputSchema = profileVersionInputSchema.extend({
  image: z.instanceof(File),
});

export type ProfileDraftInput = z.infer<typeof profileDraftInputSchema>;
