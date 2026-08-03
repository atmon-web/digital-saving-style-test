import { NextResponse, type NextRequest } from 'next/server';

import {
  completeAdminCallback,
  type AdminCallbackClient,
} from '@/src/features/admin/auth/callback';
import { safeAdminDestination } from '@/src/features/admin/auth/require-admin';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const intendedRoute = safeAdminDestination(request.nextUrl.searchParams.get('next'));
  const client = await createServerSupabaseClient();
  const result = await completeAdminCallback(client as AdminCallbackClient | null, code);

  if (result.status === 'authorized') {
    return NextResponse.redirect(new URL(intendedRoute, request.url));
  }

  const reason = result.status === 'unavailable' ? 'unavailable'
    : result.status === 'denied' ? 'denied'
      : 'invalid-link';
  return NextResponse.redirect(new URL(`/admin/login?reason=${reason}`, request.url));
}
