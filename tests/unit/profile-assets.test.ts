import { access } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { PROFILE_IMAGE_BY_CODE } from '@/src/domain/profile-mapping';

const EXPECTED_PROFILE_ASSETS = [
  ['AAAA', 1], ['AAAB', 2], ['AABA', 3], ['AABB', 4],
  ['ABAA', 5], ['ABAB', 6], ['ABBA', 7], ['ABBB', 8],
  ['BAAA', 9], ['BAAB', 10], ['BABA', 11], ['BABB', 12],
  ['BBAA', 13], ['BBAB', 14], ['BBBA', 15], ['BBBB', 16],
] as const;

function publicAssetPath(assetPath: string): string {
  return path.join(process.cwd(), 'public', ...assetPath.split('/').filter(Boolean));
}

describe('profile image assets', () => {
  it('keeps every original PNG and provides a matched optimized WebP', async () => {
    for (const [code, number] of EXPECTED_PROFILE_ASSETS) {
      const image = PROFILE_IMAGE_BY_CODE[code];
      const original = `/images/profiles/original/${number}.png`;
      const optimized = `/images/profiles/optimized/${number}.webp`;

      expect(image).toEqual({ original, optimized });
      await expect(access(publicAssetPath(original))).resolves.toBeUndefined();
      await expect(access(publicAssetPath(optimized))).resolves.toBeUndefined();

      const originalMetadata = await sharp(publicAssetPath(original)).metadata();
      const optimizedMetadata = await sharp(publicAssetPath(optimized)).metadata();

      expect(originalMetadata.format).toBe('png');
      expect(optimizedMetadata.format).toBe('webp');
      expect(optimizedMetadata.width).toBeLessThanOrEqual(1600);
      expect(optimizedMetadata.height).toBeLessThanOrEqual(1600);
    }
  });
});
