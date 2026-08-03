import { NextResponse } from 'next/server';

import { createServerSupabaseClient } from '@/src/lib/supabase/server';

const publishedImagePath = /^optimized\/[AB]{4}\/[a-zA-Z0-9_-]+\.webp$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await params;
  const path = segments.join('/');
  if (!publishedImagePath.test(path)) {
    return NextResponse.json({ error: 'Profile image not found.' }, { status: 404 });
  }

  const client = await createServerSupabaseClient();
  if (!client) {
    return NextResponse.json({ error: 'Profile images are unavailable.' }, { status: 503 });
  }
  const { data, error } = await client.storage.from('profile-images').download(path);
  if (error || !data) {
    return NextResponse.json({ error: 'Profile image not found.' }, { status: 404 });
  }

  return new NextResponse(data, {
    headers: {
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
