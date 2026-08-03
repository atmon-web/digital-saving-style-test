import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';

import type { AdminCallbackClient, AdminCallbackResult } from './callback';
import { safeAdminDestination } from './require-admin';
import { resolveCanonicalSiteOrigin, type SiteEnvironment } from './site-origin';

interface CallbackHandlerDependencies {
  environment: SiteEnvironment;
  createClient(): Promise<AdminCallbackClient | null>;
  completeCallback(
    client: AdminCallbackClient | null,
    code: string | null,
  ): Promise<AdminCallbackResult>;
}

export async function handleAdminCallbackRequest(
  request: NextRequest,
  dependencies: CallbackHandlerDependencies,
): Promise<NextResponse> {
  const canonicalOrigin = resolveCanonicalSiteOrigin(dependencies.environment);
  if (!canonicalOrigin) {
    return NextResponse.json(
      { error: 'Administrator sign-in is unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const code = request.nextUrl.searchParams.get('code');
  const intendedRoute = safeAdminDestination(request.nextUrl.searchParams.get('next'));
  let result: AdminCallbackResult;
  try {
    const client = await dependencies.createClient();
    result = await dependencies.completeCallback(client, code);
  } catch {
    result = { status: 'unavailable' };
  }

  if (result.status === 'authorized') {
    return NextResponse.redirect(new URL(intendedRoute, canonicalOrigin));
  }

  const reason = result.status === 'unavailable' ? 'unavailable'
    : result.status === 'denied' ? 'denied'
      : 'invalid-link';
  return NextResponse.redirect(new URL(`/admin/login?reason=${reason}`, canonicalOrigin));
}
