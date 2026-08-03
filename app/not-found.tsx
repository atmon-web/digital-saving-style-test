import Link from 'next/link';

import { readRequestLocale } from '@/src/lib/i18n/request-locale';

export default async function NotFound() {
  const locale = await readRequestLocale();
  const english = locale === 'en-GB';

  return (
    <main className="mx-auto flex min-h-[75vh] w-full max-w-xl flex-col items-center justify-center gap-5 px-5 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--ink-muted)]">404</p>
      <h1 className="text-4xl font-black">
        {english ? 'We could not find that result' : '没有找到这个结果'}
      </h1>
      <p className="text-lg text-[var(--ink-muted)]">
        {english
          ? 'The link may be incomplete. You can return home or retake the assessment.'
          : '这个链接可能不完整。你可以返回首页，或重新完成测试。'}
      </p>
      <nav aria-label={english ? 'Not-found recovery' : '未找到页面恢复选项'} className="flex flex-wrap justify-center gap-4">
        <Link href="/" className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4">
          {english ? 'Back to the start' : '返回首页'}
        </Link>
        <Link href="/test" className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4">
          {english ? 'Retake the assessment' : '重新测试'}
        </Link>
      </nav>
    </main>
  );
}
