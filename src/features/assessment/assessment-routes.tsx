'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { LanguageSwitch } from '@/src/components/ui/language-switch';
import { seedContent } from '@/src/content/seed';
import type { Locale } from '@/src/domain/types';
import { writeLocale } from '@/src/lib/i18n';

import {
  AssessmentHomeScreen,
  AssessmentProvider,
  AssessmentQuestionScreen,
  CalculatingScreen,
  FollowUpScreen,
  type AssessmentNavigator,
} from './assessment-provider';

export type AssessmentRouteView = 'home' | 'test' | 'follow-up' | 'calculating';

export interface AssessmentRouteProps {
  view: AssessmentRouteView;
  initialLocale: Locale;
}

export function AssessmentRoute({ view, initialLocale }: AssessmentRouteProps) {
  const router = useRouter();
  const navigator = useMemo<AssessmentNavigator>(() => ({
    push: (path) => router.push(path),
    replace: (path) => router.replace(path),
  }), [router]);

  return (
    <AssessmentProvider
      content={seedContent}
      navigator={navigator}
      initialLocale={initialLocale}
      createSessionOnMount={view === 'test'}
    >
      {view === 'home' && <AssessmentHomeScreen />}
      {view === 'test' && <AssessmentQuestionScreen />}
      {view === 'follow-up' && <FollowUpScreen />}
      {view === 'calculating' && <CalculatingScreen />}
    </AssessmentProvider>
  );
}

const ABOUT_COPY = {
  'zh-CN': {
    title: '关于这项探索',
    intro: '这是一套描述数字保存习惯的轻量测评，关注行为倾向，而不是给人贴标签。',
    method: '24 道核心题平均分布在收集、整理、留存和重访四个维度。只有某个维度接近中点时，才会出现一道具体情境题。',
    privacy: '首版默认在浏览器本地保存答案和进度。无需注册，也不会询问姓名、邮箱或其他联系方式。',
    boundary: '结果不是医学或心理诊断，也不代表某一种保存方式比其他方式更健康或更正确。',
    back: '返回首页',
  },
  'en-GB': {
    title: 'About this exploration',
    intro: 'This short assessment describes digital saving habits and behavioural tendencies without labelling people.',
    method: 'Twenty-four core questions are shared evenly across collecting, organising, retaining and revisiting. A concrete scenario appears only when a dimension sits near the midpoint.',
    privacy: 'The first version keeps answers and progress in your browser by default. No registration, name, email address or other contact details are requested.',
    boundary: 'Results are not a medical or psychological diagnosis, and no saving style is presented as healthier or more correct than another.',
    back: 'Back to the introduction',
  },
} as const;

export function AboutRoute({ initialLocale }: { initialLocale: Locale }) {
  const [locale, setLocale] = useState(initialLocale);
  const copy = ABOUT_COPY[locale];

  function changeLocale(nextLocale: Locale): void {
    setLocale(nextLocale);
    writeLocale(nextLocale);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-5 py-8 sm:px-8 sm:py-12">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">{copy.back}</Link>
        <LanguageSwitch locale={locale} onChange={changeLocale} />
      </div>
      <article className="space-y-7 rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 shadow-[7px_7px_0_var(--ink)] sm:p-10">
        <h1 className="text-4xl font-black">{copy.title}</h1>
        <p className="text-xl leading-relaxed">{copy.intro}</p>
        <section className="space-y-2">
          <h2 className="text-2xl font-bold">{locale === 'zh-CN' ? '方法' : 'Method'}</h2>
          <p className="leading-relaxed text-[var(--ink-muted)]">{copy.method}</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-bold">{locale === 'zh-CN' ? '隐私' : 'Privacy'}</h2>
          <p className="leading-relaxed text-[var(--ink-muted)]">{copy.privacy}</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-bold">{locale === 'zh-CN' ? '边界' : 'Boundaries'}</h2>
          <p className="leading-relaxed text-[var(--ink-muted)]">{copy.boundary}</p>
        </section>
      </article>
    </main>
  );
}
