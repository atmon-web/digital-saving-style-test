'use client';

import { useState } from 'react';

import { IllustrationFrame } from '@/src/components/ui/illustration-frame';
import type { Locale, SavingProfile } from '@/src/domain/types';
import { resolveText } from '@/src/lib/i18n';

export interface ProfileHeroProps {
  profile: SavingProfile;
  locale: Locale;
}

export function ProfileHero({ profile, locale }: ProfileHeroProps) {
  const [usingOriginal, setUsingOriginal] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const name = resolveText(profile.name, locale);
  const otherName = resolveText(profile.name, locale === 'zh-CN' ? 'en-GB' : 'zh-CN');
  const alt = resolveText(profile.image.alt, locale);

  return (
    <section className="grid items-center gap-8 lg:grid-cols-[0.9fr_1.1fr]">
      {imageFailed ? (
        <IllustrationFrame label={alt} className="min-h-[360px]">
          <div className="flex min-h-[290px] flex-col items-center justify-center text-center">
            <span className="text-sm font-bold tracking-[0.2em]">{profile.code}</span>
            <strong className="mt-3 text-2xl">{name}</strong>
          </div>
        </IllustrationFrame>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={usingOriginal ? profile.image.original : profile.image.optimized}
          alt={alt}
          loading="eager"
          fetchPriority="high"
          onError={() => {
            if (usingOriginal) setImageFailed(true);
            else setUsingOriginal(true);
          }}
          className="mx-auto aspect-square w-full max-w-xl rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[8px_8px_0_var(--ink)]"
          style={{ objectFit: 'contain' }}
        />
      )}
      <div className="space-y-5">
        <p className="text-sm font-black uppercase tracking-[0.2em] text-[var(--ink-muted)]">
          {locale === 'zh-CN' ? '你的数字保存类型' : 'Your digital saving style'} · {profile.code}
        </p>
        <div>
          <h1 className="text-balance text-4xl font-black leading-tight sm:text-6xl">{name}</h1>
          <p className="mt-2 text-xl font-semibold text-[var(--ink-muted)]">{otherName}</p>
        </div>
        <p className="text-2xl font-bold leading-relaxed">{resolveText(profile.tagline, locale)}</p>
        <p className="text-lg leading-relaxed text-[var(--ink-muted)]">
          {resolveText(profile.description, locale)}
        </p>
      </div>
    </section>
  );
}
