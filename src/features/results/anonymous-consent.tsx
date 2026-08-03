'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';

import { CalmButton } from '@/src/components/ui/calm-button';
import type { Locale } from '@/src/domain/types';

import {
  submitAnonymousResult,
  type AnonymousResultDraft,
  type AnonymousResultSubmission,
  type AnonymousSubmissionResult,
} from './submit-anonymous-result';

export type { AnonymousResultDraft } from './submit-anonymous-result';

export interface AnonymousConsentProps {
  enabled: boolean;
  locale: Locale;
  draft: AnonymousResultDraft;
  submit?: (submission: AnonymousResultSubmission) => Promise<AnonymousSubmissionResult>;
  createSubmissionId?: () => string;
}

function randomSubmissionId(): string {
  return crypto.randomUUID();
}

export function AnonymousConsent({
  enabled,
  locale,
  draft,
  submit = submitAnonymousResult,
  createSubmissionId = randomSubmissionId,
}: AnonymousConsentProps) {
  const [consented, setConsented] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<AnonymousSubmissionResult | null>(null);
  const submissionId = useRef<string | null>(null);

  if (!enabled) return null;

  async function shareResult() {
    if (!consented || pending || result?.ok) return;
    submissionId.current ??= createSubmissionId();
    setPending(true);
    try {
      setResult(await submit({
        ...draft,
        language: locale,
        consent: true,
        anonymousSessionId: submissionId.current,
      }));
    } catch {
      setResult({ ok: false, retryable: true, status: 'unavailable' });
    } finally {
      setPending(false);
    }
  }

  const english = locale === 'en-GB';
  const terminalFailure = result?.ok === false && !result.retryable;
  return (
    <section
      aria-label={english ? 'Anonymous research contribution' : '匿名研究贡献'}
      className="space-y-4 rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--mist-blue)] p-6"
    >
      <div className="space-y-2">
        <h2 className="text-2xl font-black">
          {english ? 'Optionally contribute your result' : '可选择匿名贡献你的结果'}
        </h2>
        <p className="font-semibold">
          {english
            ? 'This is separate from taking the test. Nothing is shared unless you actively agree below.'
            : '这与完成测试相互独立。只有你在下方主动同意后，数据才会被分享。'}
        </p>
        <p className="text-sm text-[var(--ink-muted)]">
          {english
            ? 'Your answers, follow-up choices, four dimension scores, result type, language and content versions will be shared.'
            : '将分享你的答案、追问题选择、四个维度分数、结果类型、语言和内容版本。'}
        </p>
        <p className="text-sm text-[var(--ink-muted)]">
          {english
            ? 'We do not add your name, email, account, device details or your saved assessment session ID.'
            : '我们不会添加你的姓名、邮箱、账户、设备信息或已保存的测试会话编号。'}
        </p>
      </div>

      <label className="flex items-start gap-3 font-semibold">
        <input
          checked={consented}
          className="mt-1 h-5 w-5 shrink-0"
          disabled={pending || result?.ok === true || terminalFailure}
          onChange={(event) => {
            setConsented(event.target.checked);
            if (!event.target.checked) setResult(null);
          }}
          type="checkbox"
        />
        <span>
          {english
            ? 'I agree to anonymously share the data listed above for research and service improvement.'
            : '我同意匿名分享上述数据，用于研究和改进服务。'}
        </span>
      </label>

      {!result?.ok && !terminalFailure && (
        <CalmButton disabled={!consented || pending} onClick={shareResult}>
          {pending
            ? (english ? 'Sharing…' : '正在分享…')
            : result?.retryable
              ? (english ? 'Try sharing again' : '重试分享')
              : (english ? 'Share anonymous result' : '分享匿名结果')}
        </CalmButton>
      )}

      {result?.ok && (
        <p role="status" className="font-semibold">
          {english ? 'Thank you. Your anonymous result was shared.' : '谢谢。你的匿名结果已分享。'}
        </p>
      )}
      {result && !result.ok && result.retryable && (
        <p role="status" className="font-semibold text-[var(--ink-muted)]">
          {english
            ? 'Your result could not be shared. Your result page is still available.'
            : '结果暂时无法分享，但你仍可正常查看结果页面。'}
        </p>
      )}
      {terminalFailure && (
        <div className="space-y-3" role="status">
          <p className="font-semibold text-[var(--ink-muted)]">
            {result.status === 'disabled'
              ? (english
                ? 'Anonymous result collection is currently closed. Your result page is still available.'
                : '匿名结果收集目前已关闭。你仍可正常查看结果页面。')
              : (english
                ? 'This saved result no longer matches the current test. Your result page is still available.'
                : '这份已保存结果与当前测试不再匹配。你仍可正常查看结果页面。')}
          </p>
          {result.status !== 'disabled' && (
            <Link
              className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4"
              href="/test"
            >
              {english ? 'Retake with current questions' : '使用当前题目重新测试'}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
