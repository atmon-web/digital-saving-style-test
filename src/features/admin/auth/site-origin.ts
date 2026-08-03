export type SiteEnvironment = Readonly<Record<string, string | undefined>>;

function isLoopback(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

export function resolveCanonicalSiteOrigin(environment: SiteEnvironment): string | null {
  const candidate = environment.NEXT_PUBLIC_SITE_URL;
  if (!candidate) return null;

  try {
    const url = new URL(candidate);
    const isProduction = environment.NODE_ENV === 'production';
    const validProtocol = url.protocol === 'https:'
      || (!isProduction && url.protocol === 'http:' && isLoopback(url.hostname));
    const isBareOrigin = url.pathname === '/'
      && !url.search
      && !url.hash
      && !url.username
      && !url.password;

    if (!validProtocol || !isBareOrigin) return null;
    return url.origin;
  } catch {
    return null;
  }
}
