import { forwardRef } from 'react';

import type { Dimension, Locale, LocalizedText, SavingProfile } from '@/src/domain/types';
import { getDimensionCopy } from '@/src/features/results/dimension-scale';
import { resolveText } from '@/src/lib/i18n';

const DIMENSIONS = [
  'collection',
  'organization',
  'retention',
  'revisiting',
] as const satisfies readonly Dimension[];

export interface ShareCardProps {
  profile: SavingProfile;
  locale: Locale;
  percentages: Record<Dimension, number>;
  siteName: LocalizedText;
}

export const ShareCard = forwardRef<HTMLElement, ShareCardProps>(function ShareCard(
  { profile, locale, percentages, siteName },
  ref,
) {
  return (
    <section
      ref={ref}
      data-result-code={profile.code}
      className="flex flex-col overflow-hidden bg-[var(--paper)] p-20 text-[var(--ink)]"
      style={{ width: 1080, height: 1350 }}
    >
      <header className="flex items-center justify-between border-b-4 border-[var(--ink)] pb-8">
        <p className="text-3xl font-black">{resolveText(siteName, locale)}</p>
        <p className="text-2xl font-bold tracking-[0.2em]">{profile.code}</p>
      </header>
      <div className="flex flex-1 flex-col justify-center gap-12">
        <div className="space-y-5">
          <p className="text-3xl font-bold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            {locale === 'zh-CN' ? '我的数字保存类型' : 'My digital saving style'}
          </p>
          <h2 className="text-8xl font-black leading-none">{resolveText(profile.name, locale)}</h2>
          <p className="text-4xl font-bold leading-snug">{resolveText(profile.tagline, locale)}</p>
        </div>
        <div className="grid grid-cols-2 gap-6">
          {DIMENSIONS.map((dimension) => {
            const copy = getDimensionCopy(dimension, locale);
            const percentage = percentages[dimension];
            return (
              <div key={dimension} className="rounded-3xl border-4 border-[var(--ink)] bg-[var(--surface)] p-7">
                <div className="flex justify-between text-3xl font-black">
                  <span>{copy.label}</span>
                  <span>{percentage}%</span>
                </div>
                <div className="mt-5 h-7 overflow-hidden rounded-full border-4 border-[var(--ink)] bg-white">
                  <div className="h-full bg-[var(--sage)]" style={{ width: `${percentage}%` }} />
                </div>
                <div className="mt-3 flex justify-between gap-4 text-lg font-bold text-[var(--ink-muted)]">
                  <span>{copy.start}</span><span>{copy.end}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <footer className="border-t-4 border-[var(--ink)] pt-7 text-2xl font-semibold text-[var(--ink-muted)]">
        {locale === 'zh-CN'
          ? '这是一份关于数字习惯的轻松探索，不是医学或心理诊断。'
          : 'A gentle exploration of digital habits — not a medical or psychological diagnosis.'}
      </footer>
    </section>
  );
});
