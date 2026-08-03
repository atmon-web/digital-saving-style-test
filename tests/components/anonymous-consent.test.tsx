import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AnonymousConsent,
  type AnonymousResultDraft,
} from '@/src/features/results/anonymous-consent';

const draft: AnonymousResultDraft = {
  testVersion: 'v1',
  questionVersion: 'v1',
  scoringVersion: 'v1',
  language: 'en-GB',
  answers: {
    q1: 5, q2: 1, q3: 5, q4: 1, q5: 1, q6: 5,
    q7: 1, q8: 5, q9: 5, q10: 1, q11: 5, q12: 1,
    q13: 1, q14: 5, q15: 1, q16: 5, q17: 5, q18: 1,
    q19: 5, q20: 1, q21: 1, q22: 5, q23: 1, q24: 5,
  },
  followUpAnswers: {},
  scores: { collection: 1, organization: 1, retention: 1, revisiting: 1 },
  resultCode: 'AAAA',
};

afterEach(cleanup);

describe('anonymous result consent', () => {
  it('is absent when the published collection setting is disabled', () => {
    render(<AnonymousConsent enabled={false} locale="en-GB" draft={draft} />);

    expect(screen.queryByRole('region', { name: 'Anonymous research contribution' }))
      .not.toBeInTheDocument();
  });

  it('starts unchecked and cannot submit without a separate affirmative choice', async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    render(
      <AnonymousConsent enabled locale="en-GB" draft={draft} submit={submit} />,
    );

    const consent = screen.getByRole('checkbox', { name: /I agree to anonymously share/i });
    const button = screen.getByRole('button', { name: 'Share anonymous result' });
    expect(consent).not.toBeChecked();
    expect(button).toBeDisabled();

    await user.click(button);
    expect(submit).not.toHaveBeenCalled();
  });

  it('submits only after opt-in with a fresh identifier unrelated to the assessment session', async () => {
    const user = userEvent.setup();
    const submit = vi.fn().mockResolvedValue({ ok: true, status: 'submitted' });
    render(
      <AnonymousConsent
        enabled
        locale="en-GB"
        draft={draft}
        createSubmissionId={() => '00000000-0000-4000-8000-000000000014'}
        submit={submit}
      />,
    );

    expect(screen.getByText(/Your answers, follow-up choices, four dimension scores/i))
      .toBeInTheDocument();
    expect(screen.getByText(/We do not add your name, email, account, device details/i))
      .toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /I agree to anonymously share/i }));
    await user.click(screen.getByRole('button', { name: 'Share anonymous result' }));

    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith({
      ...draft,
      consent: true,
      anonymousSessionId: '00000000-0000-4000-8000-000000000014',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Thank you');
  });

  it('does not retry automatically and reuses the one-time id for an explicit retry', async () => {
    const user = userEvent.setup();
    const submit = vi.fn()
      .mockResolvedValueOnce({ ok: false, retryable: true, status: 'unavailable' })
      .mockResolvedValueOnce({ ok: true, status: 'already-submitted' });
    render(
      <AnonymousConsent
        enabled
        locale="en-GB"
        draft={draft}
        createSubmissionId={() => '00000000-0000-4000-8000-000000000015'}
        submit={submit}
      />,
    );

    await user.click(screen.getByRole('checkbox', { name: /I agree to anonymously share/i }));
    await user.click(screen.getByRole('button', { name: 'Share anonymous result' }));

    expect(await screen.findByRole('status')).toHaveTextContent('could not be shared');
    expect(submit).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Try sharing again' }));
    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit.mock.calls[1]?.[0].anonymousSessionId)
      .toBe(submit.mock.calls[0]?.[0].anonymousSessionId);
  });

  it.each([
    ['en-GB', 'This saved result no longer matches the current test.', 'Retake with current questions'],
    ['zh-CN', '这份已保存结果与当前测试不再匹配。', '使用当前题目重新测试'],
  ] as const)('locks a non-retryable %s payload and offers a localized retest link', async (
    locale,
    message,
    linkName,
  ) => {
    const user = userEvent.setup();
    const submit = vi.fn().mockResolvedValue({
      ok: false,
      retryable: false,
      status: 'invalid',
    });
    render(
      <AnonymousConsent enabled locale={locale} draft={{ ...draft, language: locale }} submit={submit} />,
    );

    const consent = screen.getByRole('checkbox');
    await user.click(consent);
    await user.click(screen.getByRole('button'));

    expect(await screen.findByRole('status')).toHaveTextContent(message);
    expect(consent).toBeDisabled();
    expect(screen.queryByRole('button', { name: /share|sharing|retry|重试|分享/i }))
      .not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: linkName })).toHaveAttribute('href', '/test');
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['en-GB', 'Anonymous result collection is currently closed.'],
    ['zh-CN', '匿名结果收集目前已关闭。'],
  ] as const)('shows a terminal collection-disabled message in %s without a retry', async (
    locale,
    message,
  ) => {
    const user = userEvent.setup();
    const submit = vi.fn().mockResolvedValue({
      ok: false,
      retryable: false,
      status: 'disabled',
    });
    render(
      <AnonymousConsent enabled locale={locale} draft={{ ...draft, language: locale }} submit={submit} />,
    );

    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button'));

    expect(await screen.findByRole('status')).toHaveTextContent(message);
    expect(screen.queryByRole('button', { name: /share|sharing|retry|重试|分享/i }))
      .not.toBeInTheDocument();
    expect(submit).toHaveBeenCalledTimes(1);
  });
});
