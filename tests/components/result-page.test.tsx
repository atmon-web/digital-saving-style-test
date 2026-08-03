import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { seedContent } from '@/src/content/seed';
import { createContentFingerprint } from '@/src/content/fingerprint';
import { RESULT_SNAPSHOT_STORAGE_KEY } from '@/src/features/assessment/assessment-provider';
import { ResultPage } from '@/src/features/results/result-page';

class MemoryStorage implements Storage {
  readonly #values = new Map<string, string>();

  get length(): number {
    return this.#values.size;
  }

  clear(): void {
    this.#values.clear();
  }

  getItem(key: string): string | null {
    return this.#values.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.#values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.#values.delete(key);
  }

  setItem(key: string, value: string): void {
    this.#values.set(key, value);
  }
}

function personalisedSnapshot() {
  return {
    sessionId: 'session-1',
    testVersion: 'v1',
    questionVersion: 'v1',
    scoringVersion: 'v1',
    contentFingerprint: createContentFingerprint(seedContent),
    locale: 'zh-CN',
    result: {
      code: 'ABAB',
      neighbourCode: 'BBAB',
      dimensions: {
        collection: { average: 2.96, side: 'A', percentage: 49, usedFollowUp: true },
        organization: { average: 4.2, side: 'B', percentage: 80, usedFollowUp: false },
        retention: { average: 1.8, side: 'A', percentage: 20, usedFollowUp: false },
        revisiting: { average: 4.6, side: 'B', percentage: 90, usedFollowUp: false },
      },
    },
    createdAt: '2026-08-03T00:00:00.000Z',
  };
}

function personalisedStorage(snapshot = personalisedSnapshot()): Storage {
  const storage = new MemoryStorage();
  storage.setItem(RESULT_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
  return storage;
}

function rawResultStorage(raw: string): Storage {
  const storage = new MemoryStorage();
  storage.setItem(RESULT_SNAPSHOT_STORAGE_KEY, raw);
  return storage;
}

function anonymousSnapshot(content = {
  ...seedContent,
  settings: { ...seedContent.settings, anonymousCollectionEnabled: true },
}) {
  const answers = Object.fromEntries(seedContent.questions.map((question) => [
    question.id,
    question.scoringDirection === 'forward' ? 1 : 5,
  ]));
  return {
    sessionId: 'assessment-session-must-not-be-submitted',
    testVersion: 'v1',
    questionVersion: 'v1',
    scoringVersion: 'v1',
    contentFingerprint: createContentFingerprint(content),
    locale: 'en-GB',
    answers,
    followUpAnswers: {},
    scores: { collection: 1, organization: 1, retention: 1, revisiting: 1 },
    result: {
      code: 'AAAA',
      neighbourCode: 'BAAA',
      dimensions: {
        collection: { average: 1, side: 'A', percentage: 0, usedFollowUp: false },
        organization: { average: 1, side: 'A', percentage: 0, usedFollowUp: false },
        retention: { average: 1, side: 'A', percentage: 0, usedFollowUp: false },
        revisiting: { average: 1, side: 'A', percentage: 0, usedFollowUp: false },
      },
    },
    createdAt: '2026-08-03T00:00:00.000Z',
  };
}

afterEach(() => {
  cleanup();
  document.documentElement.lang = 'en';
  document.cookie = 'digital-saving-style-locale=; Max-Age=0; Path=/';
});

describe('result page', () => {
  it('shows the separate consent choice only for a local result when collection is published on', () => {
    const enabledContent = {
      ...seedContent,
      settings: { ...seedContent.settings, anonymousCollectionEnabled: true },
    };
    const snapshot = anonymousSnapshot(enabledContent);

    const { rerender } = render(
      <ResultPage
        content={enabledContent}
        resultCode="AAAA"
        initialLocale="en-GB"
        resultStorage={rawResultStorage(JSON.stringify(snapshot))}
      />,
    );
    expect(screen.getByRole('region', { name: 'Anonymous research contribution' }))
      .toBeInTheDocument();

    const disabledContent = {
      ...enabledContent,
      settings: { ...enabledContent.settings, anonymousCollectionEnabled: false },
    };
    snapshot.contentFingerprint = createContentFingerprint(disabledContent);
    rerender(
      <ResultPage
        content={disabledContent}
        resultCode="AAAA"
        initialLocale="en-GB"
        resultStorage={rawResultStorage(JSON.stringify(snapshot))}
      />,
    );
    expect(screen.queryByRole('region', { name: 'Anonymous research contribution' }))
      .not.toBeInTheDocument();
  });

  it('does not offer submission on a shared result page without a completed local snapshot', () => {
    const content = {
      ...seedContent,
      settings: { ...seedContent.settings, anonymousCollectionEnabled: true },
    };

    render(
      <ResultPage
        content={content}
        resultCode="AAAA"
        initialLocale="en-GB"
        resultStorage={new MemoryStorage()}
      />,
    );

    expect(screen.queryByRole('region', { name: 'Anonymous research contribution' }))
      .not.toBeInTheDocument();
  });

  it('renders repository-provided profile content instead of the bundled seed', async () => {
    const content = {
      ...seedContent,
      profiles: seedContent.profiles.map((profile) => profile.code === 'ABAB'
        ? { ...profile, name: { ...profile.name, enGB: 'Remote Cloud Librarian' } }
        : profile),
    };
    const snapshot = personalisedSnapshot();
    snapshot.contentFingerprint = createContentFingerprint(content);

    render(
      <ResultPage
        content={content}
        resultCode="ABAB"
        initialLocale="en-GB"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(await screen.findByRole('heading', { name: 'Remote Cloud Librarian' }))
      .toBeInTheDocument();
  });

  it('uses the published result-card site name instead of hard-coded branding', () => {
    const content = {
      ...seedContent,
      settings: {
        ...seedContent.settings,
        resultCardSiteName: { zhCN: '远程结果卡', enGB: 'Remote Result Card' },
      },
    };
    const snapshot = personalisedSnapshot();
    snapshot.contentFingerprint = createContentFingerprint(content);
    render(<ResultPage content={content} resultCode="ABAB" initialLocale="en-GB" resultStorage={personalisedStorage(snapshot)} />);

    expect(document.querySelector('[data-result-code="ABAB"]')).toHaveTextContent('Remote Result Card');
  });

  it('shows the complete personalised profile and calculated neighbour', async () => {
    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage()}
      />,
    );

    const profileImage = await screen.findByRole('img', { name: /云端图书馆长/ });
    expect(profileImage).toHaveAttribute('src', '/images/profiles/optimized/6.webp');
    expect(profileImage).toHaveStyle({ objectFit: 'contain' });
    expect(profileImage).toHaveAttribute('loading', 'eager');
    expect(screen.getByRole('heading', { name: '云端图书馆长' })).toBeInTheDocument();
    expect(screen.queryByText('Cloud Librarian')).not.toBeInTheDocument();

    expect(screen.getByRole('meter', { name: '收集' })).toHaveAttribute('aria-valuenow', '49');
    expect(screen.getByRole('meter', { name: '整理' })).toHaveAttribute('aria-valuenow', '80');
    expect(screen.getByRole('meter', { name: '留存' })).toHaveAttribute('aria-valuenow', '20');
    expect(screen.getByRole('meter', { name: '重访' })).toHaveAttribute('aria-valuenow', '90');
    expect(screen.getAllByText('精选收集').length).toBeGreaterThan(0);
    expect(screen.getAllByText('广泛收集').length).toBeGreaterThan(0);

    const strengths = screen.getByRole('region', { name: '你的优势' });
    const challenges = screen.getByRole('region', { name: '可能的挑战' });
    expect(within(strengths).getAllByRole('listitem')).toHaveLength(2);
    expect(within(challenges).getAllByRole('listitem')).toHaveLength(2);
    const etiquetteTip = screen.getByRole('region', { name: '你的数字礼仪小建议' });
    expect(within(etiquetteTip).getByRole('heading', { name: '你的数字礼仪小建议' }))
      .toBeInTheDocument();
    expect(etiquetteTip).toHaveTextContent(
      '这些建议不是要求用户变成另一种类型，而是帮助每一种保存方式更照顾未来的自己、共同使用文件的人，以及不必要的数字存储。',
    );
    expect(etiquetteTip).toHaveTextContent(
      '你的系统可能很完整，但别人不一定知道该从哪里开始。可以在重要的共享文件夹中加入一份简短说明，写清楚文件用途、命名方式和最新版本。',
    );
    expect(screen.queryByRole('region', { name: '一个小建议' })).not.toBeInTheDocument();

    expect(screen.getByText('你也有一点像……')).toBeInTheDocument();
    expect(screen.getByText('知识花园主')).toBeInTheDocument();
    const neighbourImage = screen.getByRole('img', { name: /知识花园主/ });
    expect(neighbourImage).toHaveAttribute('src', '/images/profiles/optimized/14.webp');
    expect(neighbourImage).toHaveAttribute('loading', 'lazy');

    const shareCard = document.querySelector<HTMLElement>('[data-result-code="ABAB"]');
    expect(shareCard).toHaveStyle({ width: '1080px', height: '1350px' });
    expect(shareCard).toHaveTextContent('云端图书馆长');
    expect(shareCard).toHaveTextContent('49%');
    expect(shareCard).toHaveTextContent('这是一份关于数字习惯的轻松探索，不是医学或心理诊断。');

    fireEvent.error(profileImage);
    fireEvent.error(neighbourImage);
    expect(profileImage).toHaveAttribute('src', '/images/profiles/original/6.png');
    expect(neighbourImage).toHaveAttribute('src', '/images/profiles/original/14.png');

    fireEvent.error(profileImage);
    fireEvent.error(neighbourImage);
    const profileFallback = screen.getByRole('img', { name: /云端图书馆长/ });
    const neighbourFallback = screen.getByRole('img', { name: /知识花园主/ });
    expect(profileFallback.tagName).toBe('DIV');
    expect(neighbourFallback.tagName).toBe('DIV');
    expect(within(profileFallback).getByText('ABAB')).toBeInTheDocument();
    expect(within(neighbourFallback).getByText('BBAB')).toBeInTheDocument();
  });

  it('keeps the calculated percentages unchanged when the language changes', async () => {
    const user = userEvent.setup();
    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage()}
      />,
    );

    await screen.findByRole('meter', { name: '收集' });
    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByRole('heading', { name: 'Cloud Librarian' })).toBeInTheDocument();
    expect(screen.queryByText('云端图书馆长')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Cloud Librarian/ })).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Collecting' })).toHaveAttribute('aria-valuenow', '49');
    expect(screen.getByRole('meter', { name: 'Organising' })).toHaveAttribute('aria-valuenow', '80');
    expect(screen.getByRole('meter', { name: 'Retaining' })).toHaveAttribute('aria-valuenow', '20');
    expect(screen.getByRole('meter', { name: 'Revisiting' })).toHaveAttribute('aria-valuenow', '90');
    const etiquetteTip = screen.getByRole('region', { name: 'Your Digital Etiquette Tip' });
    expect(within(etiquetteTip).getByRole('heading', { name: 'Your Digital Etiquette Tip' }))
      .toBeInTheDocument();
    expect(etiquetteTip).toHaveTextContent(
      'These suggestions are not about changing your saving style. They are small ways to help you care for your future self, share digital files more thoughtfully, and avoid unnecessary digital storage.',
    );
    expect(etiquetteTip).toHaveTextContent(
      'Your system may be well organised, but other people may not know where to begin. Add a short guide to important shared folders explaining their purpose, naming rules and current version.',
    );
    expect(screen.queryByRole('region', { name: 'One gentle suggestion' })).not.toBeInTheDocument();
  });

  it('shows generic content for a valid shared code without inventing scale values', () => {
    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={new MemoryStorage()}
      />,
    );

    expect(screen.getByRole('heading', { name: '云端图书馆长' })).toBeInTheDocument();
    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
    expect(screen.queryByText('你也有一点像……')).not.toBeInTheDocument();
  });

  it('shows a friendly not-found state for an invalid result code', () => {
    render(
      <ResultPage
        resultCode="ZZZZ"
        initialLocale="zh-CN"
        resultStorage={new MemoryStorage()}
      />,
    );

    expect(screen.getByRole('heading', { name: '没有找到这个结果' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回首页' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();
  });

  it.each([
    ['blank session id', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.sessionId = '   ';
    }],
    ['invalid timestamp', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.createdAt = 'not-a-timestamp';
    }],
    ['invalid locale', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.locale = 'fr-FR';
    }],
  ])('uses the generic state for a malformed snapshot with %s', (_case, corrupt) => {
    const snapshot = personalisedSnapshot();
    corrupt(snapshot);

    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it('uses the generic state for a stale test-version snapshot', () => {
    const snapshot = personalisedSnapshot();
    snapshot.testVersion = 'v0';

    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it.each([
    ['question version', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.questionVersion = 'v0';
    }],
    ['scoring version', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.scoringVersion = 'v0';
    }],
    ['content fingerprint', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.contentFingerprint = 'content-v1-stale';
    }],
  ])('uses the generic state for a stale %s snapshot', (_label, mutate) => {
    const snapshot = personalisedSnapshot();
    mutate(snapshot);

    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it('uses the generic state when stored dimension sides do not encode the route code', () => {
    const snapshot = personalisedSnapshot();
    snapshot.result.dimensions.collection.side = 'B';

    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it('uses the generic state for malformed snapshot JSON', () => {
    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={rawResultStorage('{not-json')}
      />,
    );

    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it('uses the generic state for an incomplete dimension snapshot', () => {
    const snapshot = personalisedSnapshot();
    delete (snapshot.result.dimensions as Partial<typeof snapshot.result.dimensions>).retention;

    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it.each([
    ['route code differs from stored code', 'AAAB', personalisedSnapshot()],
    ['stored code differs from route code', 'ABAB', {
      ...personalisedSnapshot(),
      result: { ...personalisedSnapshot().result, code: 'AAAB' },
    }],
  ])('uses the generic state when %s', (_case, routeCode, snapshot) => {
    render(
      <ResultPage
        resultCode={routeCode}
        initialLocale="zh-CN"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it('uses the generic state for an inconsistent stored neighbour', () => {
    const snapshot = personalisedSnapshot();
    snapshot.result.neighbourCode = 'AAAA';

    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it.each([
    ['out-of-range percentage', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.result.dimensions.organization.percentage = 101;
    }],
    ['non-finite average encoded by JSON', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.result.dimensions.organization.average = Number.NaN;
    }],
  ])('uses the generic state for %s', (_case, corrupt) => {
    const snapshot = personalisedSnapshot();
    corrupt(snapshot);

    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it.each([
    ['in-range percentage differs from the average', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.result.dimensions.organization.percentage = 0;
    }],
    ['side differs from the non-ambiguous average', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.result.dimensions.collection.average = 4.2;
      snapshot.result.dimensions.collection.percentage = 80;
    }],
    ['usedFollowUp is false for an ambiguous average', (snapshot: ReturnType<typeof personalisedSnapshot>) => {
      snapshot.result.dimensions.collection.usedFollowUp = false;
    }],
  ])('uses the generic state when canonical dimension integrity fails: %s', (_case, corrupt) => {
    const snapshot = personalisedSnapshot();
    corrupt(snapshot);

    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage(snapshot)}
      />,
    );

    expect(screen.getByText('完成测试以查看你的具体位置')).toBeInTheDocument();
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
  });

  it('offers an explicit local download after native sharing is rejected', async () => {
    const user = userEvent.setup();
    const file = new File(['image'], 'digital-saving-style-ABAB-zh-CN.png', {
      type: 'image/png',
    });
    const shareImage = vi.fn().mockImplementation(async (
      _element: HTMLElement,
      _locale: string,
      options?: { delivery?: 'auto' | 'download' },
    ) => options?.delivery === 'download'
      ? { ok: true, method: 'download', file }
      : {
          ok: false,
          retryable: true,
          failure: 'share',
          errorMessage: '分享没有完成。你可以重试，或在此设备上下载图片。',
          file,
        });
    render(
      <ResultPage
        resultCode="ABAB"
        initialLocale="zh-CN"
        resultStorage={personalisedStorage()}
        shareImage={shareImage}
      />,
    );

    await user.click(await screen.findByRole('button', { name: '分享或下载结果图' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('分享没有完成');
    expect(screen.getByRole('button', { name: '重试分享' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '下载图片' }));
    expect(shareImage).toHaveBeenCalledTimes(2);
    expect(shareImage.mock.calls[1]?.[2]).toEqual({ delivery: 'download' });
    expect(await screen.findByText('结果图已下载。')).toHaveAttribute('role', 'status');
  });

  it('restores the local result after hydration without changing the server markup early', async () => {
    const storage = personalisedStorage();
    const result = (
      <ResultPage resultCode="ABAB" initialLocale="zh-CN" resultStorage={storage} />
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(result);
    document.body.append(container);
    expect(container).toHaveTextContent('完成测试以查看你的具体位置');
    expect(container.querySelector('meter')).toBeNull();

    const recoverableErrors: unknown[] = [];
    let root: Root | null = null;
    try {
      await act(async () => {
        root = hydrateRoot(container, result, {
          onRecoverableError: (error) => recoverableErrors.push(error),
        });
      });

      expect(container.querySelectorAll('meter')).toHaveLength(4);
      expect(recoverableErrors).toEqual([]);
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });
});
