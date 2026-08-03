export interface AdminOverviewSummary {
  completeness: string;
  draftCount: number;
  missingEnglishFields: number;
  imageCount: number;
  versions: { test: string; questions: string; scoring: string };
  source: 'live' | 'unavailable';
}

interface AdminOverviewProps {
  summary: AdminOverviewSummary;
}

export function AdminOverview({ summary }: AdminOverviewProps) {
  const cards = [
    { label: 'Content completeness', value: summary.completeness, note: 'Profiles, questions, follow-ups and settings' },
    { label: 'Drafts', value: String(summary.draftCount), note: 'Items not yet visible publicly' },
    { label: 'Missing en-GB fields', value: String(summary.missingEnglishFields), note: 'English copy still requiring attention' },
    { label: 'Profile images', value: String(summary.imageCount), note: 'Profiles with original and optimised artwork' },
  ];

  return (
    <section aria-labelledby="overview-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">Workspace overview</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl" id="overview-title">Content readiness</h1>
        </div>
        <span className="rounded-full bg-[var(--sage)]/35 px-4 py-2 text-sm font-semibold">
          {summary.source === 'live' ? 'Live database' : 'Database unavailable'}
        </span>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article className="rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5" key={card.label}>
            <h2 className="text-sm font-semibold text-[var(--ink-muted)]">{card.label}</h2>
            <strong className="mt-3 block text-2xl leading-tight">{card.value}</strong>
            <p className="mt-3 text-sm text-[var(--ink-muted)]">{card.note}</p>
          </article>
        ))}
      </div>

      <section className="mt-6 rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5" aria-labelledby="versions-title">
        <h2 className="font-bold" id="versions-title">Current published versions</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <div><dt className="text-sm text-[var(--ink-muted)]">Test</dt><dd className="mt-1 font-semibold">{summary.versions.test}</dd></div>
          <div><dt className="text-sm text-[var(--ink-muted)]">Questions</dt><dd className="mt-1 font-semibold">{summary.versions.questions}</dd></div>
          <div><dt className="text-sm text-[var(--ink-muted)]">Scoring</dt><dd className="mt-1 font-semibold">{summary.versions.scoring}</dd></div>
        </dl>
      </section>
    </section>
  );
}
