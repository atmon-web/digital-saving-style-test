import 'server-only';

interface LogoutClient {
  auth: {
    signOut(): Promise<{ error: unknown }>;
  };
}

export class AdminLogoutError extends Error {
  constructor() {
    super('Could not clear the local administrator session.');
    this.name = 'AdminLogoutError';
  }
}

export async function endAdminSession(
  client: LogoutClient | null,
  clearLocalAuthCookies: () => Promise<boolean>,
): Promise<'signed-out' | 'local-only'> {
  let remoteSignOutFailed = client === null;

  if (client) {
    try {
      const { error } = await client.auth.signOut();
      remoteSignOutFailed = Boolean(error);
    } catch {
      remoteSignOutFailed = true;
    }
  }

  const cleared = await clearLocalAuthCookies();
  if (!cleared) throw new AdminLogoutError();
  return remoteSignOutFailed ? 'local-only' : 'signed-out';
}
