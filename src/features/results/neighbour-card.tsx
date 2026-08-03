'use client';

import { useState } from 'react';

import { IllustrationFrame } from '@/src/components/ui/illustration-frame';
import type { Locale, SavingProfile } from '@/src/domain/types';
import { resolveText } from '@/src/lib/i18n';

export interface NeighbourCardProps {
  profile: SavingProfile;
  locale: Locale;
}

export function NeighbourCard({ profile, locale }: NeighbourCardProps) {
  const [usingOriginal, setUsingOriginal] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const name = resolveText(profile.name, locale);
  const alt = resolveText(profile.image.alt, locale);

  return (
    <aside className="grid gap-5 rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--mist-blue)] p-5 shadow-[6px_6px_0_var(--ink)] sm:grid-cols-[180px_1fr] sm:p-7">
      {imageFailed ? (
        <IllustrationFrame label={alt} className="min-h-44 p-4 shadow-none">
          <div className="flex min-h-36 flex-col items-center justify-center text-center">
            <span className="text-xs font-bold tracking-[0.2em]">{profile.code}</span>
            <strong className="mt-2">{name}</strong>
          </div>
        </IllustrationFrame>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={usingOriginal ? profile.image.original : profile.image.optimized}
          alt={alt}
          loading="lazy"
          onError={() => {
            if (usingOriginal) setImageFailed(true);
            else setUsingOriginal(true);
          }}
          className="aspect-square w-full rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)]"
          style={{ objectFit: 'contain' }}
        />
      )}
      <div className="self-center space-y-2">
        <p className="font-black uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          {locale === 'zh-CN' ? '你也有一点像……' : 'You are also a little like…'}
        </p>
        <h2 className="text-3xl font-black">{name}</h2>
        <p className="font-semibold text-[var(--ink-muted)]">
          {resolveText(profile.tagline, locale)}
        </p>
      </div>
    </aside>
  );
}
