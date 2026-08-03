import Link from 'next/link';

import type { AdminProfileRecord } from './queries';

interface ProfileGridProps {
  records: AdminProfileRecord[];
  selectedVersion: string;
  availableVersions: string[];
}

function updatedLabel(value: string | null): string {
  if (!value) return 'Not in database';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown' : new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
  }).format(date);
}

export function ProfileGrid({ records, selectedVersion, availableVersions }: ProfileGridProps) {
  return (
    <section aria-labelledby="profiles-heading">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">Profile content</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl" id="profiles-heading">All 16 saving styles</h1>
        <p className="mt-3 max-w-3xl text-[var(--ink-muted)]">Drafts stay private until a complete 16-profile version is explicitly published.</p>
      </div>
      {availableVersions.length > 1 ? (
        <form className="mt-6 flex flex-wrap items-end gap-3" method="get">
          <label className="grid gap-2 font-semibold">
            Profile version
            <select className="rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white px-4 py-2" defaultValue={selectedVersion} name="version">
              {availableVersions.map((version) => <option key={version} value={version}>{version}</option>)}
            </select>
          </label>
          <button className="rounded-full border-2 border-[var(--ink)] px-5 py-2 font-semibold" type="submit">View version</button>
        </form>
      ) : null}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {records.map((record) => (
          <article className="overflow-hidden rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)]" key={record.profile.code}>
            {record.previewImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="aspect-square w-full border-b-2 border-[var(--ink)] object-contain" src={record.previewImageUrl} alt={record.profile.image.alt.enGB} />
            ) : (
              <div className="grid aspect-square place-items-center border-b-2 border-[var(--ink)] bg-[var(--paper)] font-black">{record.profile.code}</div>
            )}
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <strong>{record.profile.code}</strong>
                <span className="rounded-full bg-[var(--mist-blue)]/40 px-3 py-1 text-xs font-bold capitalize">{record.status}</span>
              </div>
              <h2 className="mt-3 text-lg font-bold">{record.profile.name.zhCN}</h2>
              <p className="text-sm text-[var(--ink-muted)]">{record.profile.name.enGB}</p>
              <p className="mt-3 text-xs text-[var(--ink-muted)]">Version {record.profile.version} · Updated {updatedLabel(record.updatedAt)}</p>
              <Link className="mt-4 inline-flex font-bold underline decoration-2 underline-offset-4" href={`/admin/profiles/${record.profile.code}?version=${encodeURIComponent(selectedVersion)}`}>Edit profile</Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
