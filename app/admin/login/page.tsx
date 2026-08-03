import Link from 'next/link';

import { AdminLoginForm } from '@/src/features/admin/auth/login-form';
import { safeAdminDestination } from '@/src/features/admin/auth/require-admin';

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminLoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = safeAdminDestination(typeof params.next === 'string' ? params.next : undefined);
  const reason = typeof params.reason === 'string' ? params.reason : undefined;
  const notice = reason === 'unavailable'
    ? 'Administrator sign-in is not configured for this environment.'
    : reason === 'denied'
      ? 'Access denied.'
      : reason === 'invalid-link'
        ? 'This sign-in link is invalid or has expired. Request a new one.'
        : null;

  return (
    <main className="grid min-h-screen place-items-center p-5 sm:p-8">
      <section className="w-full max-w-md rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 shadow-[8px_8px_0_var(--mist-blue)] sm:p-9" aria-labelledby="admin-login-title">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">Administrator workspace</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight" id="admin-login-title">Secure sign in</h1>
        <p className="mt-3 text-sm leading-6 text-[var(--ink-muted)]">
          Enter your approved administrator email. We’ll send a one-time sign-in link.
        </p>
        {notice ? (
          <p className="mt-5 rounded-[var(--radius-sm)] bg-[var(--soft-yellow)]/25 p-3 text-sm" role="alert">{notice}</p>
        ) : null}
        <div className="mt-6"><AdminLoginForm intendedRoute={next} /></div>
        <Link className="mt-6 inline-flex text-sm font-semibold underline underline-offset-4" href="/">Return to the public test</Link>
      </section>
    </main>
  );
}
