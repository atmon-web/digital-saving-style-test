'use client';

import type { MouseEvent } from 'react';
import Link from 'next/link';

import type { Locale } from '@/src/domain/types';

export interface LeaveAssessmentLinkProps {
  locale: Locale;
  hasAnswers: boolean;
  onLeave: () => void;
  confirmLeave?: (message: string) => boolean;
}

export function LeaveAssessmentLink({
  locale,
  hasAnswers,
  onLeave,
  confirmLeave = (message) => window.confirm(message),
}: LeaveAssessmentLinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>): void {
    event.preventDefault();
    const message = locale === 'zh-CN'
      ? '你的进度已保存在这台设备上。确定要离开测试吗？'
      : 'Your progress is saved on this device. Are you sure you want to leave the assessment?';
    if (hasAnswers && !confirmLeave(message)) return;
    onLeave();
  }

  return (
    <Link
      href="/"
      onClick={handleClick}
      className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-[var(--ink-muted)] underline decoration-2 underline-offset-4"
    >
      {locale === 'zh-CN' ? '离开测试' : 'Leave assessment'}
    </Link>
  );
}
