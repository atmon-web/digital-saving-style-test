import type { NextRequest } from 'next/server';

import { refreshSupabaseSession } from '@/src/lib/supabase/proxy-session';

export async function proxy(request: NextRequest) {
  // Refresh only; protected routes still enforce the active administrator allowlist.
  return refreshSupabaseSession(request, { environment: process.env });
}

export const config = { matcher: ['/admin/:path*'] };
