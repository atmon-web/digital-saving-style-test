import { access, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const PROFILE_COUNT = 16;
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const originalDirectory = path.join(projectRoot, 'public', 'images', 'profiles', 'original');
const optimizedDirectory = path.join(projectRoot, 'public', 'images', 'profiles', 'optimized');

async function optimizeProfileImages() {
  const sources = Array.from({ length: PROFILE_COUNT }, (_, index) => (
    path.join(originalDirectory, `${index + 1}.png`)
  ));

  await Promise.all(sources.map((source) => access(source)));
  await mkdir(optimizedDirectory, { recursive: true });

  for (const [index, source] of sources.entries()) {
    const destination = path.join(optimizedDirectory, `${index + 1}.webp`);

    await sharp(source)
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(destination);

    console.log(`Optimized ${path.basename(source)} -> ${path.basename(destination)}`);
  }
}

try {
  await optimizeProfileImages();
} catch (error) {
  console.error('Profile image optimization failed:', error);
  process.exitCode = 1;
}
