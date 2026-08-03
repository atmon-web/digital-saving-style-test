import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import RootLayout from '@/app/layout';
import { createContentFingerprint } from '@/src/content/fingerprint';
import { seedContent } from '@/src/content/seed';
import type { AnswerValue, Dimension, SeedContent } from '@/src/domain/types';
import {
  AssessmentHomeScreen,
  AssessmentProvider,
  AssessmentQuestionScreen,
  CalculatingScreen,
  FollowUpScreen,
  RESULT_SNAPSHOT_STORAGE_KEY,
  type AssessmentNavigator,
} from '@/src/features/assessment/assessment-provider';
import { createSessionStore, type SessionStore } from '@/src/lib/session/store';
import type { AssessmentSession } from '@/src/lib/session/types';

const requestCookie = vi.hoisted(() => ({
  get: vi.fn<(name: string) => { name: string; value: string } | undefined>(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: requestCookie.get }),
}));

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

function orderedQuestionIds(): string[] {
  return seedContent.questions.map((question) => question.id);
}

function answersFor(
  dimensionScores: Record<Dimension, AnswerValue>,
): Record<string, AnswerValue> {
  return Object.fromEntries(seedContent.questions.map((question) => {
    const convertedScore = dimensionScores[question.dimension];
    const rawScore = question.scoringDirection === 'reverse'
      ? (6 - convertedScore) as AnswerValue
      : convertedScore;
    return [question.id, rawScore];
  }));
}

function session(overrides: Partial<AssessmentSession> = {}): AssessmentSession {
  return {
    id: 'session-1',
    testVersion: 'v1',
    questionVersion: 'v1',
    scoringVersion: 'v1',
    questionOrder: orderedQuestionIds(),
    answers: {},
    followUpAnswers: {},
    currentIndex: 0,
    locale: 'zh-CN',
    revision: 0,
    updatedAt: '2026-08-03T00:00:00.000Z',
    ...overrides,
  };
}

function storeWith(initialSession?: AssessmentSession): SessionStore {
  const storage = new MemoryStorage();
  const store = createSessionStore({ storage, broadcastChannelFactory: null });
  if (initialSession) store.write(initialSession);
  return store;
}

function navigator() {
  return {
    push: vi.fn<(path: string) => void>(),
    replace: vi.fn<(path: string) => void>(),
  };
}

function FlowHarness({
  children,
  initialSession,
  routeNavigator = navigator(),
  createSessionOnMount = true,
  content = seedContent,
  providedStore,
}: {
  children: ReactNode;
  initialSession?: AssessmentSession;
  routeNavigator?: AssessmentNavigator;
  createSessionOnMount?: boolean;
  content?: SeedContent;
  providedStore?: SessionStore;
}) {
  return (
    <AssessmentProvider
      content={content}
      store={providedStore ?? storeWith(initialSession)}
      initialLocale={initialSession?.locale ?? 'zh-CN'}
      createSessionOnMount={createSessionOnMount}
      createQuestionOrder={orderedQuestionIds}
      navigator={routeNavigator}
    >
      {children}
    </AssessmentProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.cookie = 'digital-saving-style-locale=; Max-Age=0; Path=/';
  document.documentElement.lang = 'en';
  requestCookie.get.mockReset();
});

describe('hydration-safe local restoration', () => {
  it('hydrates preparing markup without a recoverable error, then restores the saved question', async () => {
    const routeNavigator = navigator();
    const serverStore = storeWith();
    const restoredStore = storeWith(session({ currentIndex: 3, answers: { q4: 4 } }));
    const assessment = (store: SessionStore) => (
      <AssessmentProvider
        content={seedContent}
        store={store}
        initialLocale="zh-CN"
        createQuestionOrder={orderedQuestionIds}
        navigator={routeNavigator}
      >
        <AssessmentQuestionScreen />
      </AssessmentProvider>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(assessment(serverStore));
    document.body.append(container);
    const recoverableErrors: unknown[] = [];
    let root: Root | null = null;

    try {
      await act(async () => {
        root = hydrateRoot(container, assessment(restoredStore), {
          onRecoverableError: (error) => recoverableErrors.push(error),
        });
      });

      expect(container).toHaveTextContent('4 / 24');
      expect(container).toHaveTextContent('发现内容已经过时、重复或没有价值时');
      expect(container.querySelector<HTMLInputElement>('input[value="4"]')).toBeChecked();
      expect(recoverableErrors).toEqual([]);
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });

  it.each([
    ['follow-up', <FollowUpScreen key="follow-up" />, session({
      answers: answersFor({ collection: 3, organization: 1, retention: 1, revisiting: 1 }),
    }), '很长的灵感合集'],
    ['calculating', <CalculatingScreen key="calculating" resultStorage={new MemoryStorage()} />, session({
      answers: answersFor({ collection: 1, organization: 5, retention: 1, revisiting: 5 }),
    }), '正在整理你的保存模式'],
  ])('shows neutral restoring copy on %s before revealing restored content', async (
    _route,
    routeScreen,
    restoredSession,
    restoredCopy,
  ) => {
    const assessment = (store: SessionStore) => (
      <AssessmentProvider
        content={seedContent}
        store={store}
        initialLocale="zh-CN"
        createSessionOnMount={false}
        createQuestionOrder={orderedQuestionIds}
        navigator={navigator()}
      >
        {routeScreen}
      </AssessmentProvider>
    );
    const serverMarkup = renderToString(assessment(storeWith()));

    expect(serverMarkup).toContain('正在恢复本地进度');
    expect(serverMarkup).not.toContain('先完成核心题目');

    const container = document.createElement('div');
    container.innerHTML = serverMarkup;
    document.body.append(container);
    const recoverableErrors: unknown[] = [];
    let root: Root | null = null;

    try {
      await act(async () => {
        root = hydrateRoot(container, assessment(storeWith(restoredSession)), {
          onRecoverableError: (error) => recoverableErrors.push(error),
        });
      });
      expect(container).toHaveTextContent(restoredCopy);
      expect(recoverableErrors).toEqual([]);
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });

  it('derives English initial content and the root html language from the request cookie', async () => {
    requestCookie.get.mockImplementation((name) => name === 'digital-saving-style-locale'
      ? { name, value: 'en-GB' }
      : undefined);
    const { readRequestLocale } = await import('@/src/lib/i18n/request-locale');

    await expect(readRequestLocale()).resolves.toBe('en-GB');

    const layoutMarkup = renderToString(await RootLayout({ children: <p>English content</p> }));
    expect(layoutMarkup).toContain('<html lang="en-GB"');

    const homeMarkup = renderToString(
      <AssessmentProvider
        content={seedContent}
        store={storeWith()}
        initialLocale="en-GB"
        createSessionOnMount={false}
        createQuestionOrder={orderedQuestionIds}
        navigator={navigator()}
      >
        <AssessmentHomeScreen />
      </AssessmentProvider>,
    );
    expect(homeMarkup).toContain('About 3 minutes');
    expect(homeMarkup).not.toContain('约 3 分钟');
  });

  it.each([
    ['an old test version', session({ testVersion: 'v0' })],
    ['the wrong number of active questions', session({
      questionOrder: orderedQuestionIds().slice(0, 23),
    })],
    ['a duplicate and missing active question', session({
      questionOrder: [...orderedQuestionIds().slice(0, 23), 'q1'],
    })],
    ['a question outside current active content', session({
      questionOrder: [...orderedQuestionIds().slice(0, 23), 'q99'],
    })],
  ])('rejects %s even when the stored session is schema-valid', async (_case, staleSession) => {
    const store = storeWith(staleSession);
    render(
      <AssessmentProvider
        content={seedContent}
        store={store}
        initialLocale="zh-CN"
        createQuestionOrder={orderedQuestionIds}
        navigator={navigator()}
      >
        <AssessmentQuestionScreen />
      </AssessmentProvider>,
    );

    await screen.findByText('1 / 24');
    expect(store.read()).toMatchObject({
      testVersion: 'v1',
      questionOrder: orderedQuestionIds(),
      answers: {},
      currentIndex: 0,
    });
  });
});

describe('core assessment answer flow', () => {
  it('blocks a new direct test session during maintenance', async () => {
    const store = storeWith();
    const content = { ...seedContent, settings: { ...seedContent.settings, maintenanceMode: true } };
    render(<FlowHarness content={content} providedStore={store}><AssessmentQuestionScreen /></FlowHarness>);

    expect(await screen.findByRole('status')).toHaveTextContent(/maintenance/i);
    expect(store.read()).toBeNull();
  });

  it('allows an existing compatible session to resume during maintenance', async () => {
    const content = { ...seedContent, settings: { ...seedContent.settings, maintenanceMode: true } };
    const existing = session({ contentFingerprint: createContentFingerprint(content) });
    render(<FlowHarness content={content} initialSession={existing}><AssessmentQuestionScreen /></FlowHarness>);

    expect(await screen.findByText('1 / 24')).toBeInTheDocument();
  });

  it('resumes a real pre-maintenance session when maintenance is the only content change', async () => {
    const beforeMaintenance = {
      ...seedContent,
      settings: { ...seedContent.settings, maintenanceMode: false },
    };
    const duringMaintenance = {
      ...beforeMaintenance,
      settings: { ...beforeMaintenance.settings, maintenanceMode: true },
    };
    const existing = session({
      answers: { q1: 4 },
      contentFingerprint: createContentFingerprint(beforeMaintenance),
    });

    render(
      <FlowHarness content={duringMaintenance} initialSession={existing}>
        <AssessmentQuestionScreen />
      </FlowHarness>,
    );

    expect(await screen.findByText('1 / 24')).toBeInTheDocument();
    expect(document.getElementById('answer-q1-4')).toBeChecked();
  });

  it('requires an answer, advances explicitly, and restores the answer after going back', async () => {
    const user = userEvent.setup();
    render(<FlowHarness><AssessmentQuestionScreen /></FlowHarness>);

    expect(await screen.findByText('1 / 24')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '下一题' })).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: '比较像我' }));
    expect(screen.getByText('1 / 24')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '下一题' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: '下一题' }));
    await user.click(screen.getByRole('button', { name: '上一题' }));

    expect(screen.getByRole('radio', { name: '比较像我' })).toBeChecked();
  });

  it('maps number keys 1 through 5 to radio values without auto-advancing, then Enter advances', async () => {
    const user = userEvent.setup();
    render(<FlowHarness><AssessmentQuestionScreen /></FlowHarness>);
    await screen.findByText('1 / 24');

    const labels = ['完全不像我', '不太像我', '有点像也有点不像', '比较像我', '非常像我'];
    for (let value = 1; value <= 5; value += 1) {
      await user.keyboard(String(value));
      expect(screen.getByRole('radio', { name: labels[value - 1] })).toBeChecked();
      expect(screen.getByText('1 / 24')).toBeInTheDocument();
    }

    await user.keyboard('{Enter}');
    expect(screen.getByText('2 / 24')).toBeInTheDocument();
  });

  it('uses arrow keys to change the radio value without navigating pages', async () => {
    const user = userEvent.setup();
    render(<FlowHarness><AssessmentQuestionScreen /></FlowHarness>);
    await screen.findByText('1 / 24');

    await user.click(screen.getByRole('radio', { name: '有点像也有点不像' }));
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: '比较像我' })).toBeChecked();
    expect(screen.getByText('1 / 24')).toBeInTheDocument();

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: '有点像也有点不像' })).toBeChecked();
    expect(screen.getByText('1 / 24')).toBeInTheDocument();
  });

  it('preserves the selected answer and question while switching language', async () => {
    const user = userEvent.setup();
    render(<FlowHarness><AssessmentQuestionScreen /></FlowHarness>);
    await screen.findByText('1 / 24');

    await user.click(screen.getByRole('radio', { name: '比较像我' }));
    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByText(/When I see an image, link or passage/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Quite like me' })).toBeChecked();
    expect(screen.getByText('1 / 24')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('lang', 'en-GB');
  });

  it('exposes the current one-based position through progress semantics', async () => {
    render(<FlowHarness><AssessmentQuestionScreen /></FlowHarness>);

    const progress = await screen.findByRole('progressbar', { name: '测试进度' });
    expect(progress).toHaveAttribute('aria-valuemin', '1');
    expect(progress).toHaveAttribute('aria-valuemax', '24');
    expect(progress).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByText('1 / 24')).toHaveAttribute('aria-current', 'step');
  });

  it('restores the saved question and answer from a local session', () => {
    render(
      <FlowHarness initialSession={session({ currentIndex: 3, answers: { q4: 4 } })}>
        <AssessmentQuestionScreen />
      </FlowHarness>,
    );

    expect(screen.getByText('4 / 24')).toBeInTheDocument();
    expect(screen.getByText(/发现内容已经过时/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '比较像我' })).toBeChecked();
  });

  it('asks for confirmation before leaving an assessment with answers', async () => {
    const user = userEvent.setup();
    const routeNavigator = navigator();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(
      <FlowHarness
        initialSession={session({ answers: { q1: 4 } })}
        routeNavigator={routeNavigator}
      >
        <AssessmentQuestionScreen />
      </FlowHarness>,
    );

    await user.click(screen.getByRole('link', { name: '离开测试' }));
    expect(confirm).toHaveBeenCalledWith('你的进度已保存在这台设备上。确定要离开测试吗？');
    expect(routeNavigator.push).not.toHaveBeenCalled();

    await user.click(screen.getByRole('link', { name: '离开测试' }));
    expect(routeNavigator.push).toHaveBeenCalledWith('/');
  });
});

describe('local-first introduction and follow-up routing', () => {
  it('renders the supplied homepage illustration without the old overlay labels', () => {
    render(
      <FlowHarness createSessionOnMount={false}>
        <AssessmentHomeScreen />
      </FlowHarness>,
    );

    expect(screen.getByRole('img', { name: '整理数字保存内容的手绘插图' }))
      .toHaveAttribute('src', expect.stringContaining('home-hero.png'));
    expect(screen.queryByText(/收集.*整理.*留存.*重访/)).not.toBeInTheDocument();
  });

  it('renders the approved homepage title and introduction in both languages', async () => {
    const user = userEvent.setup();
    render(
      <FlowHarness createSessionOnMount={false}>
        <AssessmentHomeScreen />
      </FlowHarness>,
    );

    expect(screen.getByRole('heading', { name: '你如何与自己保存的数字内容相处？' }))
      .toBeInTheDocument();
    expect(screen.getByText('用 24 个轻松的问题，了解你在收集、整理、留存和重新使用数字内容时最自然的倾向，并帮助你建立更有意识、更负责任的数字保存习惯。'))
      .toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByRole('heading', { name: 'How Do You Live with the Digital Things You Save?' }))
      .toBeInTheDocument();
    expect(screen.getByText('Answer 24 light-touch questions to discover your natural tendencies when collecting, organising, keeping and revisiting digital content, and learn how to develop more mindful and responsible digital saving habits.'))
      .toBeInTheDocument();
  });

  it('starts a new anonymous session from the bilingual introduction', async () => {
    const user = userEvent.setup();
    const routeNavigator = navigator();
    const store = storeWith();
    render(
      <AssessmentProvider
        content={seedContent}
        store={store}
        initialLocale="zh-CN"
        createSessionOnMount={false}
        createQuestionOrder={orderedQuestionIds}
        navigator={routeNavigator}
      >
        <AssessmentHomeScreen />
      </AssessmentProvider>,
    );

    expect(screen.getByText('约 3 分钟')).toBeInTheDocument();
    expect(screen.getByText('这不是医学或心理诊断。')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    await user.click(screen.getByRole('button', { name: '开始探索我的保存模式' }));

    expect(store.read()).toMatchObject({ answers: {}, currentIndex: 0, locale: 'zh-CN' });
    expect(store.read()?.questionOrder).toEqual(orderedQuestionIds());
    expect(routeNavigator.push).toHaveBeenCalledWith('/test');
  });

  it('renders only the scenario for the one middle dimension', () => {
    const completed = answersFor({ collection: 3, organization: 1, retention: 1, revisiting: 1 });
    render(
      <FlowHarness initialSession={session({ answers: completed })} createSessionOnMount={false}>
        <FollowUpScreen />
      </FlowHarness>,
    );

    expect(screen.getByRole('heading', { name: '还差一点点' })).toBeInTheDocument();
    expect(screen.getByText(/很长的灵感合集/)).toBeInTheDocument();
    expect(screen.queryByText(/新项目下载了很多图片和文件/)).not.toBeInTheDocument();
  });

  it('presents multiple middle-dimension prompts in fixed dimension order', async () => {
    const user = userEvent.setup();
    const completed = answersFor({ collection: 3, organization: 3, retention: 3, revisiting: 3 });
    render(
      <FlowHarness initialSession={session({ answers: completed })} createSessionOnMount={false}>
        <FollowUpScreen />
      </FlowHarness>,
    );

    expect(screen.getByText(/很长的灵感合集/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /先把整份内容保存下来/ }));
    expect(screen.getByText(/新项目下载了很多图片和文件/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /暂时留在下载文件夹里/ }));
    expect(screen.getByText(/一年没有打开的旧项目文件夹/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /完整保留下来/ }));
    expect(screen.getByText(/突然有了一段空闲时间/)).toBeInTheDocument();
  });

  it('skips follow-ups and replaces the route when no dimension is in the middle', async () => {
    const routeNavigator = navigator();
    const completed = answersFor({ collection: 1, organization: 5, retention: 1, revisiting: 5 });
    render(
      <FlowHarness
        initialSession={session({ answers: completed })}
        routeNavigator={routeNavigator}
        createSessionOnMount={false}
      >
        <FollowUpScreen />
      </FlowHarness>,
    );

    await vi.waitFor(() => expect(routeNavigator.replace).toHaveBeenCalledWith('/calculating'));
  });

  it('uses repository thresholds when deciding whether follow-ups are required', async () => {
    const routeNavigator = navigator();
    const content = {
      ...seedContent,
      settings: { ...seedContent.settings, lowerThreshold: 2.5, upperThreshold: 2.9 },
    };
    const completed = answersFor({ collection: 3, organization: 3, retention: 3, revisiting: 3 });
    render(
      <FlowHarness
        content={content}
        initialSession={session({
          answers: completed,
          contentFingerprint: createContentFingerprint(content),
        })}
        routeNavigator={routeNavigator}
        createSessionOnMount={false}
      >
        <FollowUpScreen />
      </FlowHarness>,
    );

    await vi.waitFor(() => expect(routeNavigator.replace).toHaveBeenCalledWith('/calculating'));
  });
});

describe('content-bound session recovery', () => {
  it('binds a compatible legacy seed session without archiving or losing answers', async () => {
    const storage = new MemoryStorage();
    const store = createSessionStore({
      storage,
      now: () => 1_786_320_000_001,
      broadcastChannelFactory: null,
    });
    store.write(session({ answers: { q1: 4 } }));

    render(
      <FlowHarness providedStore={store} content={seedContent}>
        <AssessmentQuestionScreen />
      </FlowHarness>,
    );

    await screen.findByText('1 / 24');
    expect(storage.getItem('digital-saving-style/session/archive/1786320000001')).toBeNull();
    expect(store.read()).toMatchObject({
      answers: { q1: 4 },
      contentFingerprint: createContentFingerprint(seedContent),
    });
  });

  it('archives and replaces a same-version remote session when seed fallback content differs', async () => {
    const storage = new MemoryStorage();
    const store = createSessionStore({
      storage,
      now: () => 1_786_320_000_002,
      broadcastChannelFactory: null,
    });
    const remoteContent = {
      ...seedContent,
      questions: seedContent.questions.map((question) => question.id === 'q1'
        ? { ...question, text: { ...question.text, enGB: 'Remote wording' } }
        : question),
    };
    const remoteSession = session({
      answers: { q1: 4 },
      contentFingerprint: createContentFingerprint(remoteContent),
    });
    store.write(remoteSession);

    render(
      <FlowHarness providedStore={store} content={seedContent}>
        <AssessmentQuestionScreen />
      </FlowHarness>,
    );

    await screen.findByText('1 / 24');
    expect(JSON.parse(storage.getItem(
      'digital-saving-style/session/archive/1786320000002',
    )!)).toEqual(remoteSession);
    expect(store.read()).toMatchObject({
      answers: {},
      contentFingerprint: createContentFingerprint(seedContent),
    });
  });

  it('archives a partially versioned legacy session that is not compatible', async () => {
    const storage = new MemoryStorage();
    const partialSession = session({ questionVersion: 'v0', answers: { q1: 5 } });
    const rawPartial: Partial<AssessmentSession> = { ...partialSession };
    delete rawPartial.scoringVersion;
    delete rawPartial.contentFingerprint;
    storage.setItem('digital-saving-style/session/v1', JSON.stringify(rawPartial));
    const store = createSessionStore({
      storage,
      now: () => 1_786_320_000_003,
      broadcastChannelFactory: null,
    });

    render(
      <FlowHarness providedStore={store} content={seedContent}>
        <AssessmentQuestionScreen />
      </FlowHarness>,
    );

    await screen.findByText('1 / 24');
    expect(JSON.parse(storage.getItem(
      'digital-saving-style/session/archive/1786320000003',
    )!)).toMatchObject({ questionVersion: 'v0', scoringVersion: 'v1', answers: { q1: 5 } });
    expect(store.read()).toMatchObject({
      questionVersion: 'v1',
      scoringVersion: 'v1',
      answers: {},
      contentFingerprint: createContentFingerprint(seedContent),
    });
  });
});

describe('calculation transition', () => {
  it('stores a result snapshot immediately and navigates within 1.2 seconds', async () => {
    vi.useFakeTimers();
    const routeNavigator = navigator();
    const resultStorage = new MemoryStorage();
    const completed = answersFor({ collection: 1, organization: 5, retention: 1, revisiting: 5 });
    render(
      <FlowHarness
        initialSession={session({ answers: completed })}
        routeNavigator={routeNavigator}
        createSessionOnMount={false}
      >
        <CalculatingScreen resultStorage={resultStorage} delayMs={1_200} />
      </FlowHarness>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('正在整理你的保存模式');
    expect(JSON.parse(resultStorage.getItem(RESULT_SNAPSHOT_STORAGE_KEY)!)).toMatchObject({
      sessionId: 'session-1',
      testVersion: 'v1',
      questionVersion: 'v1',
      scoringVersion: 'v1',
      contentFingerprint: createContentFingerprint(seedContent),
      answers: completed,
      followUpAnswers: {},
      scores: { collection: 1, organization: 5, retention: 1, revisiting: 5 },
      result: { code: 'ABAB' },
    });
    expect(routeNavigator.replace).not.toHaveBeenCalled();

    await act(async () => vi.advanceTimersByTimeAsync(1_200));
    expect(routeNavigator.replace).toHaveBeenCalledWith('/result/ABAB');
  });

  it('offers a visible control that skips the calm calculation transition', () => {
    vi.useFakeTimers();
    const routeNavigator = navigator();
    const completed = answersFor({ collection: 1, organization: 5, retention: 1, revisiting: 5 });
    render(
      <FlowHarness
        initialSession={session({ answers: completed })}
        routeNavigator={routeNavigator}
        createSessionOnMount={false}
      >
        <CalculatingScreen resultStorage={new MemoryStorage()} delayMs={1_200} />
      </FlowHarness>,
    );

    fireEvent.click(screen.getByRole('button', { name: '跳过等待' }));
    expect(routeNavigator.replace).toHaveBeenCalledWith('/result/ABAB');
  });
});
