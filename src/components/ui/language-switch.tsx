'use client';

import { useEffect } from 'react';

import type { Locale } from '@/src/domain/types';

export interface LanguageSwitchProps {
  locale: Locale;
  onChange: (locale: Locale) => void;
}

export function LanguageSwitch({ locale, onChange }: LanguageSwitchProps) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <div
      role="group"
      aria-label={locale === 'zh-CN' ? '选择语言' : 'Choose language'}
      className="inline-flex rounded-full border-2 border-[var(--ink)] bg-[var(--surface)] p-1"
    >
      <button
        type="button"
        aria-pressed={locale === 'zh-CN'}
        className="min-h-11 rounded-full px-4 font-semibold transition-colors aria-pressed:bg-[var(--ink)] aria-pressed:text-[var(--surface)]"
        onClick={() => onChange('zh-CN')}
      >
        中文
      </button>
      <button
        type="button"
        aria-pressed={locale === 'en-GB'}
        className="min-h-11 rounded-full px-4 font-semibold transition-colors aria-pressed:bg-[var(--ink)] aria-pressed:text-[var(--surface)]"
        onClick={() => onChange('en-GB')}
      >
        English
      </button>
    </div>
  );
}
