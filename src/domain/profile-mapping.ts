import type { ResultCode } from './types';

export const RESULT_CODES = [
  'AAAA', 'AAAB', 'AABA', 'AABB', 'ABAA', 'ABAB', 'ABBA', 'ABBB',
  'BAAA', 'BAAB', 'BABA', 'BABB', 'BBAA', 'BBAB', 'BBBA', 'BBBB',
] as const satisfies readonly ResultCode[];

export const PROFILE_IMAGE_BY_CODE = Object.fromEntries(
  RESULT_CODES.map((code, index) => [code, {
    original: `/images/profiles/original/${index + 1}.png`,
    optimized: `/images/profiles/optimized/${index + 1}.webp`,
  }]),
) as Record<ResultCode, { original: string; optimized: string }>;
