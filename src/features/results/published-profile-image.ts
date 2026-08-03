import 'server-only';

import { NextResponse } from 'next/server';

import { createAnonymousSupabaseClient } from '@/src/lib/supabase/server';

interface ReferenceResult {
  data: Record<string, string> | null;
  error: unknown;
}

interface PublishedImageClient {
  from(view: string): {
    select(columns: string): {
      eq(column: string, value: string): {
        maybeSingle(): PromiseLike<ReferenceResult>;
      };
    };
  };
  storage: {
    from(bucket: string): {
      download(path: string): Promise<{ data: Blob | null; error: unknown }>;
    };
  };
}

export interface PublishedImageDependencies {
  createAnonymousClient(): PublishedImageClient | null;
}

const defaultDependencies: PublishedImageDependencies = {
  createAnonymousClient: () => createAnonymousSupabaseClient() as unknown as PublishedImageClient | null,
};

function unavailable(message: string, status: 404 | 503 = 404): NextResponse {
  return NextResponse.json({ error: message }, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function servePublishedProfileImage(
  _request: Request,
  segments: string[],
  dependencies: PublishedImageDependencies = defaultDependencies,
): Promise<Response> {
  const path = segments.join('/');
  const optimized = /^optimized\/[AB]{4}\/[a-zA-Z0-9_-]+\.webp$/.test(path);
  const original = /^original\/[AB]{4}\/[a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp)$/.test(path);
  if (!optimized && !original) return unavailable('Profile image not found.');

  const client = dependencies.createAnonymousClient();
  if (!client) return unavailable('Profile images are unavailable.', 503);
  const column = optimized ? 'optimized_image_path' : 'original_image_path';
  try {
    const reference = await client
      .from('published_saving_profiles')
      .select(column)
      .eq(column, path)
      .maybeSingle();
    if (reference.error || reference.data?.[column] !== path) {
      return unavailable('Profile image not found.');
    }

    const { data, error } = await client.storage.from('profile-images').download(path);
    if (error || !data) return unavailable('Profile image not found.');
    const extension = path.slice(path.lastIndexOf('.') + 1);
    const contentType = extension === 'webp'
      ? 'image/webp'
      : extension === 'png' ? 'image/png' : 'image/jpeg';
    return new Response(data, {
      headers: {
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return unavailable('Profile image not found.');
  }
}
