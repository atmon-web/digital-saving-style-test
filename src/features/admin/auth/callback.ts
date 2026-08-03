import 'server-only';

import {
  getAdminAuthorization,
  type AdminAuthClient,
  type AdminIdentity,
} from './require-admin';

export interface AdminCallbackClient extends AdminAuthClient {
  auth: AdminAuthClient['auth'] & {
    exchangeCodeForSession(code: string): Promise<{ error: unknown }>;
    signOut(): Promise<unknown>;
  };
}

export type AdminCallbackResult =
  | { status: 'authorized'; identity: AdminIdentity }
  | { status: 'denied' }
  | { status: 'invalid' }
  | { status: 'unavailable' };

export async function completeAdminCallback(
  client: AdminCallbackClient | null,
  code: string | null,
): Promise<AdminCallbackResult> {
  if (!client) return { status: 'unavailable' };
  if (!code) return { status: 'invalid' };

  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) return { status: 'invalid' };

  const authorization = await getAdminAuthorization(client);
  if (authorization.status === 'authorized') return authorization;

  if (authorization.status === 'denied') {
    await client.auth.signOut();
    return { status: 'denied' };
  }

  return { status: 'invalid' };
}
