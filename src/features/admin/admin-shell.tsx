import Link from 'next/link';
import type { ReactNode } from 'react';

import type { AdminIdentity } from './auth/require-admin';

const navigation = [
  { href: '/admin/profiles', label: 'Profiles' },
  { href: '/admin/questions', label: 'Questions' },
  { href: '/admin/settings', label: 'Settings' },
] as const;

interface AdminShellProps {
  children: ReactNode;
  identity: AdminIdentity;
  signOutAction?: () => Promise<never>;
}

export function AdminShell({ children, identity, signOutAction }: AdminShellProps) {
  return (
    <div className="min-h-screen bg-[var(--paper)] lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="border-b-2 border-[var(--ink)] bg-[var(--surface)] p-4 lg:min-h-screen lg:border-r-2 lg:border-b-0 lg:p-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 lg:sticky lg:top-6 lg:block">
          <Link className="font-bold tracking-tight" href="/admin/dashboard">
            Content desk
          </Link>
          <nav aria-label="Administrator navigation" className="flex items-center gap-1 overflow-x-auto lg:mt-8 lg:grid lg:gap-2">
            {navigation.map((item) => (
              <Link
                className="rounded-full px-3 py-2 text-sm font-semibold hover:bg-[var(--mist-blue)]/35 lg:rounded-[var(--radius-sm)]"
                href={item.href}
                key={item.href}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="hidden lg:mt-10 lg:block">
            <p className="break-all text-xs text-[var(--ink-muted)]">{identity.email}</p>
            <form action={signOutAction} className="mt-3">
              <button className="w-full rounded-full border-2 border-[var(--ink)] px-3 text-sm font-semibold" type="submit">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>

      <main className="min-w-0 p-5 sm:p-8 lg:p-12">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex items-center justify-between gap-3 lg:hidden">
            <p className="min-w-0 truncate text-xs text-[var(--ink-muted)]">{identity.email}</p>
            <form action={signOutAction}>
              <button className="rounded-full border-2 border-[var(--ink)] px-4 text-sm font-semibold" type="submit">
                Sign out
              </button>
            </form>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
