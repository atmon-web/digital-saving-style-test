'use client';

import Image from 'next/image';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { CalmButton } from '@/src/components/ui/calm-button';
import { createContentFingerprint } from '@/src/content/fingerprint';
import { seedContent } from '@/src/content/seed';
import { LanguageSwitch } from '@/src/components/ui/language-switch';
import type {
  AnswerValue,
  Dimension,
  Locale,
  Question,
  SeedContent,
  Side,
} from '@/src/domain/types';
import { generateQuestionOrder } from '@/src/domain/question-order';
import {
  IncompleteAssessmentError,
  calculateDimensionAverages,
  calculateTestResult,
  classifyAverage,
  type TestResult,
} from '@/src/domain/scoring';
import { resolveText } from '@/src/lib/i18n';
import type { SessionStore } from '@/src/lib/session/store';
import type { AssessmentSession } from '@/src/lib/session/types';
import { useAssessmentSession } from '@/src/lib/session/use-assessment-session';

import { AssessmentNav } from './assessment-nav';
import { LeaveAssessmentLink } from './leave-assessment-link';
import { LikertScale } from './likert-scale';
import { ProgressHeader } from './progress-header';

const DIMENSIONS = [
  'collection',
  'organization',
  'retention',
  'revisiting',
] as const satisfies readonly Dimension[];

export const RESULT_SNAPSHOT_STORAGE_KEY = 'digital-saving-style/result/v1';

export interface AssessmentResultSnapshot {
  sessionId: string;
  testVersion: string;
  questionVersion: string;
  scoringVersion: string;
  contentFingerprint: string;
  locale: Locale;
  answers: Record<string, AnswerValue>;
  followUpAnswers: Partial<Record<Dimension, Side>>;
  scores: Record<Dimension, number>;
  result: TestResult;
  createdAt: string;
}

export interface AssessmentNavigator {
  push(path: string): void;
  replace(path: string): void;
}

interface AssessmentContextValue {
  content: SeedContent;
  session: AssessmentSession | null;
  ready: boolean;
  locale: Locale;
  navigator: AssessmentNavigator;
  persistent: boolean;
  conflict: AssessmentSession | null;
  currentQuestion: Question | null;
  selectedValue?: AnswerValue;
  currentPosition: number;
  totalQuestions: number;
  createNewSession: () => AssessmentSession;
  selectAnswer: (value: AnswerValue) => void;
  nextQuestion: () => void;
  previousQuestion: () => void;
  switchLocale: (locale: Locale) => void;
  answerFollowUp: (dimension: Dimension, side: Side) => void;
  acceptConflict: () => void;
  dismissConflict: () => void;
}

const AssessmentContext = createContext<AssessmentContextValue | null>(null);

export interface AssessmentProviderProps {
  content: SeedContent;
  children: ReactNode;
  navigator: AssessmentNavigator;
  store?: SessionStore;
  initialLocale?: Locale;
  createSessionOnMount?: boolean;
  createQuestionOrder?: (questions: Question[]) => string[];
}

function requiredFollowUps(content: SeedContent, session: AssessmentSession): Dimension[] {
  if (!content.settings.dynamicFollowUpEnabled) return [];

  const averages = calculateDimensionAverages(content.questions, session.answers);
  return DIMENSIONS.filter((dimension) => classifyAverage(
    averages[dimension],
    content.settings,
  ).needsFollowUp);
}

export function AssessmentProvider({
  content,
  children,
  navigator,
  store,
  initialLocale,
  createSessionOnMount = true,
  createQuestionOrder = (questions) => generateQuestionOrder(questions),
}: AssessmentProviderProps) {
  const assessment = useAssessmentSession(store);
  const {
    session,
    ready,
    persistent,
    conflict,
    createNew,
    replaceWithNew,
    saveAnswer,
    saveFollowUpAnswer,
    moveTo,
    setLocale,
    bindContentFingerprint,
    acceptConflict: acceptIncomingConflict,
    dismissConflict,
  } = assessment;
  const [locale, setLocaleState] = useState<Locale>(
    () => initialLocale ?? content.settings.defaultLocale,
  );
  const createdOnMount = useRef(false);
  const contentFingerprint = useMemo(() => createContentFingerprint(content), [content]);
  const seedFingerprint = useMemo(() => createContentFingerprint(seedContent), []);

  const sessionIsCompatible = useMemo(() => {
    if (
      !session
      || session.testVersion !== content.settings.testVersion
      || session.questionVersion !== content.settings.questionVersion
      || session.scoringVersion !== content.settings.scoringVersion
      || (
        session.contentFingerprint !== contentFingerprint
        && !(session.contentFingerprint === undefined && contentFingerprint === seedFingerprint)
      )
    ) return false;
    const activeIds = content.questions
      .filter((question) => question.active)
      .map((question) => question.id);
    if (session.questionOrder.length !== activeIds.length) return false;
    if (new Set(session.questionOrder).size !== activeIds.length) return false;
    const activeIdSet = new Set<string>(activeIds);
    return session.questionOrder.every((questionId) => activeIdSet.has(questionId));
  }, [content.questions, content.settings, contentFingerprint, seedFingerprint, session]);
  const usableSession = sessionIsCompatible ? session : null;

  const createNewSession = useCallback(() => createNew({
    testVersion: content.settings.testVersion,
    questionVersion: content.settings.questionVersion,
    scoringVersion: content.settings.scoringVersion,
    contentFingerprint,
    questionOrder: createQuestionOrder(content.questions),
    locale,
  }), [content.questions, content.settings, contentFingerprint, createNew, createQuestionOrder, locale]);

  const replaceSession = useCallback(() => replaceWithNew({
    testVersion: content.settings.testVersion,
    questionVersion: content.settings.questionVersion,
    scoringVersion: content.settings.scoringVersion,
    contentFingerprint,
    questionOrder: createQuestionOrder(content.questions),
    locale,
  }), [content.questions, content.settings, contentFingerprint, createQuestionOrder, locale, replaceWithNew]);

  useEffect(() => {
    if (!ready) return;
    if (session && !sessionIsCompatible) {
      if (content.settings.maintenanceMode) return;
      createdOnMount.current = true;
      replaceSession();
      return;
    }
    if (session && sessionIsCompatible && !session.contentFingerprint) {
      bindContentFingerprint(contentFingerprint);
      return;
    }
    if (
      content.settings.maintenanceMode
      || !createSessionOnMount
      || session
      || createdOnMount.current
    ) return;
    createdOnMount.current = true;
    createNewSession();
  }, [
    createNewSession,
    createSessionOnMount,
    ready,
    bindContentFingerprint,
    contentFingerprint,
    content.settings.maintenanceMode,
    replaceSession,
    session,
    sessionIsCompatible,
  ]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const totalQuestions = usableSession?.questionOrder.length ?? content.questions.filter(
    (question) => question.active,
  ).length;
  const safeIndex = usableSession && totalQuestions > 0
    ? Math.min(usableSession.currentIndex, totalQuestions - 1)
    : 0;
  const currentQuestionId = usableSession?.questionOrder[safeIndex];
  const currentQuestion = currentQuestionId
    ? content.questions.find((question) => question.id === currentQuestionId) ?? null
    : null;
  const selectedValue = currentQuestion && usableSession
    ? usableSession.answers[currentQuestion.id]
    : undefined;

  const switchLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    setLocale(nextLocale);
  }, [setLocale]);

  const selectAnswer = useCallback((value: AnswerValue) => {
    if (currentQuestion) saveAnswer(currentQuestion.id, value);
  }, [currentQuestion, saveAnswer]);

  const nextQuestion = useCallback(() => {
    if (!session || !currentQuestion || session.answers[currentQuestion.id] === undefined) return;
    if (safeIndex < totalQuestions - 1) {
      moveTo(safeIndex + 1);
      return;
    }

    try {
      navigator.push(requiredFollowUps(content, session).length > 0 ? '/follow-up' : '/calculating');
    } catch (error) {
      if (!(error instanceof IncompleteAssessmentError)) throw error;
    }
  }, [content, currentQuestion, moveTo, navigator, safeIndex, session, totalQuestions]);

  const previousQuestion = useCallback(() => {
    if (session && safeIndex > 0) moveTo(safeIndex - 1);
  }, [moveTo, safeIndex, session]);

  const answerFollowUp = useCallback((dimension: Dimension, side: Side) => {
    saveFollowUpAnswer(dimension, side);
  }, [saveFollowUpAnswer]);

  const acceptConflict = useCallback(() => {
    const accepted = acceptIncomingConflict();
    if (accepted) setLocaleState(accepted.locale);
  }, [acceptIncomingConflict]);

  const value = useMemo<AssessmentContextValue>(() => ({
    content,
    session: usableSession,
    ready,
    locale,
    navigator,
    persistent,
    conflict,
    currentQuestion,
    selectedValue,
    currentPosition: safeIndex + 1,
    totalQuestions,
    createNewSession,
    selectAnswer,
    nextQuestion,
    previousQuestion,
    switchLocale,
    answerFollowUp,
    acceptConflict,
    dismissConflict,
  }), [
    acceptConflict,
    answerFollowUp,
    conflict,
    content,
    createNewSession,
    currentQuestion,
    dismissConflict,
    locale,
    navigator,
    nextQuestion,
    persistent,
    previousQuestion,
    ready,
    safeIndex,
    selectAnswer,
    selectedValue,
    usableSession,
    switchLocale,
    totalQuestions,
  ]);

  return <AssessmentContext.Provider value={value}>{children}</AssessmentContext.Provider>;
}

function useAssessment(): AssessmentContextValue {
  const value = useContext(AssessmentContext);
  if (!value) throw new Error('Assessment components must be rendered within AssessmentProvider');
  return value;
}

function SessionNotice() {
  const { locale, persistent, conflict, acceptConflict, dismissConflict } = useAssessment();

  return (
    <>
      {!persistent && (
        <p role="status" className="rounded-[var(--radius-sm)] bg-[var(--soft-yellow)] p-3 text-sm">
          {locale === 'zh-CN'
            ? '浏览器无法持久保存进度；请在此页面中完成测试。'
            : 'This browser cannot persist progress; please finish in this tab.'}
        </p>
      )}
      {conflict && (
        <aside role="alert" className="space-y-3 rounded-[var(--radius-sm)] border-2 border-[var(--warning)] bg-[var(--surface)] p-4">
          <p>
            {locale === 'zh-CN'
              ? '另一个标签页有更新的测试进度。请选择要使用的版本。'
              : 'Another tab has newer assessment progress. Choose which version to use.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <CalmButton onClick={acceptConflict}>
              {locale === 'zh-CN' ? '使用较新进度' : 'Use newer progress'}
            </CalmButton>
            <CalmButton variant="secondary" onClick={dismissConflict}>
              {locale === 'zh-CN' ? '保留当前进度' : 'Keep this progress'}
            </CalmButton>
          </div>
        </aside>
      )}
    </>
  );
}

export function AssessmentQuestionScreen() {
  const {
    content,
    session,
    locale,
    navigator,
    currentQuestion,
    selectedValue,
    currentPosition,
    totalQuestions,
    selectAnswer,
    nextQuestion,
    previousQuestion,
    switchLocale,
  } = useAssessment();

  useEffect(() => {
    function handleKeyboard(event: KeyboardEvent): void {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      const isActionControl = target instanceof HTMLButtonElement || target instanceof HTMLAnchorElement;
      if (/^[1-5]$/.test(event.key)) {
        event.preventDefault();
        const value = Number(event.key) as AnswerValue;
        selectAnswer(value);
        document.getElementById(`answer-${currentQuestion?.id}-${value}`)?.focus();
      } else if (event.key === 'Enter' && selectedValue !== undefined && !isActionControl) {
        event.preventDefault();
        nextQuestion();
      }
    }

    document.addEventListener('keydown', handleKeyboard);
    return () => document.removeEventListener('keydown', handleKeyboard);
  }, [currentQuestion?.id, nextQuestion, selectAnswer, selectedValue]);

  if ((!session || !currentQuestion) && content.settings.maintenanceMode) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center p-6">
        <p role="status">
          {locale === 'zh-CN'
            ? '测试正在维护中，请稍后再试。 Assessment maintenance is in progress.'
            : 'The assessment is under maintenance. Please try again later.'}
        </p>
      </main>
    );
  }

  if (!session || !currentQuestion) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center p-6">
        <p role="status">{locale === 'zh-CN' ? '正在准备题目…' : 'Preparing your questions…'}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-7 px-5 py-6 sm:px-8 sm:py-10">
      <div className="flex items-center justify-between gap-4">
        <LeaveAssessmentLink
          locale={locale}
          hasAnswers={Object.keys(session.answers).length > 0}
          onLeave={() => navigator.push('/')}
        />
        <LanguageSwitch locale={locale} onChange={switchLocale} />
      </div>
      <SessionNotice />
      <ProgressHeader current={currentPosition} total={totalQuestions} locale={locale} />
      <section className="rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-white/35 p-5 shadow-[6px_6px_0_var(--ink)] sm:p-8">
        <LikertScale
          questionId={currentQuestion.id}
          question={resolveText(currentQuestion.text, locale)}
          locale={locale}
          value={selectedValue}
          onChange={selectAnswer}
        />
      </section>
      <p role="status" aria-live="polite" className="min-h-6 text-sm text-[var(--ink-muted)]">
        {selectedValue === undefined
          ? (locale === 'zh-CN' ? '请选择一个最接近你的答案。' : 'Choose the answer that feels closest to you.')
          : (locale === 'zh-CN' ? `已选择第 ${selectedValue} 项。` : `Option ${selectedValue} selected.`)}
      </p>
      <AssessmentNav
        locale={locale}
        canGoBack={currentPosition > 1}
        canGoNext={selectedValue !== undefined}
        isLast={currentPosition === totalQuestions}
        onBack={previousQuestion}
        onNext={nextQuestion}
      />
      <p className="text-center text-xs text-[var(--ink-muted)]">
        {locale === 'zh-CN'
          ? '键盘提示：按 1–5 选择，方向键调整，回答后按 Enter 继续。'
          : 'Keyboard: press 1–5 to choose, use arrow keys to adjust, then Enter to continue.'}
      </p>
    </main>
  );
}

const HOME_COPY = {
  'zh-CN': {
    eyebrow: '数字保存模式测试',
    title: '你如何与保存下来的数字内容相处？',
    intro: '用 24 个轻松的问题，看看你收集、整理、留存和重新使用数字内容时更自然的倾向。',
    duration: '约 3 分钟',
    dimensions: ['会保存多少', '如何整理', '愿意保留多久', '会不会再次打开'],
    privacy: '无需注册，也不会询问姓名或联系方式。答案和进度只保存在这台设备上。',
    disclaimer: '这不是医学或心理诊断。',
    start: '开始探索我的保存模式',
  },
  'en-GB': {
    eyebrow: 'Digital Saving Style Test',
    title: 'How do you relate to the digital things you save?',
    intro: 'Twenty-four gentle questions explore how you naturally collect, organise, retain and revisit digital content.',
    duration: 'About 3 minutes',
    dimensions: ['How much you save', 'How you organise', 'How long you keep things', 'Whether you return to them'],
    privacy: 'No registration, name or contact details. Answers and progress stay on this device.',
    disclaimer: 'This is not a medical or psychological diagnosis.',
    start: 'Discover My Saving Style',
  },
} as const;

export function AssessmentHomeScreen() {
  const { content, locale, switchLocale, createNewSession, navigator } = useAssessment();
  const copy = HOME_COPY[locale];

  function start(): void {
    createNewSession();
    navigator.push('/test');
  }

  return (
    <main className="mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-5 py-8 lg:grid-cols-[1.15fr_0.85fr] lg:px-10">
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--ink-muted)]">{copy.eyebrow}</p>
          <LanguageSwitch locale={locale} onChange={switchLocale} />
        </div>
        <h1 className="max-w-3xl text-balance text-4xl font-black leading-tight sm:text-6xl">{resolveText(content.settings.homeTitle, locale)}</h1>
        <p className="max-w-2xl text-lg leading-relaxed text-[var(--ink-muted)]">{resolveText(content.settings.homeDescription, locale)}</p>
        <p className="inline-flex rounded-full border-2 border-[var(--ink)] bg-[var(--soft-yellow)] px-4 py-2 font-bold">{copy.duration}</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {copy.dimensions.map((dimension, index) => (
            <li key={dimension} className="flex min-h-14 items-center gap-3 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] px-4 py-3 font-semibold">
              <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--sage)]">{index + 1}</span>
              {dimension}
            </li>
          ))}
        </ul>
        <div className="space-y-2 text-sm leading-relaxed text-[var(--ink-muted)]">
          <p>{copy.privacy}</p>
          <p className="font-semibold">{resolveText(content.settings.disclaimer, locale)}</p>
        </div>
        {content.settings.maintenanceMode ? (
          <p className="rounded-[var(--radius-sm)] bg-[var(--soft-yellow)] p-4 font-semibold" role="status">
            {locale === 'zh-CN' ? '测试正在维护中，请稍后再来。' : 'The assessment is under maintenance. Please return later.'}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-4">
          <CalmButton disabled={content.settings.maintenanceMode} onClick={start}>{copy.start}</CalmButton>
          <a href="/about" className="inline-flex min-h-11 items-center px-2 font-semibold underline decoration-2 underline-offset-4">
            {locale === 'zh-CN' ? '了解方法与隐私' : 'About the method and privacy'}
          </a>
        </div>
      </section>
      <figure className="overflow-hidden rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[8px_8px_0_var(--ink)]">
        <Image
          src="/images/home/home-hero.png"
          width={1254}
          height={1254}
          sizes="(min-width: 1024px) 40vw, 100vw"
          priority
          className="h-auto w-full object-contain"
          alt={locale === 'zh-CN'
            ? '整理数字保存内容的手绘插图'
            : 'Hand-drawn illustration of organising saved digital content'}
        />
      </figure>
    </main>
  );
}

function incompleteMessage(locale: Locale, navigator: AssessmentNavigator) {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center gap-5 px-5 text-center">
      <h1 className="text-3xl font-black">{locale === 'zh-CN' ? '先完成核心题目' : 'Finish the core questions first'}</h1>
      <p>{locale === 'zh-CN' ? '我们还没有找到一份完整的本地答卷。' : 'We could not find a complete local set of answers.'}</p>
      <CalmButton onClick={() => navigator.push('/test')}>
        {locale === 'zh-CN' ? '返回测试' : 'Return to assessment'}
      </CalmButton>
    </main>
  );
}

function restoringMessage(locale: Locale) {
  return (
    <main className="flex min-h-[70vh] items-center justify-center p-6 text-center">
      <p role="status">
        {locale === 'zh-CN' ? '正在恢复本地进度…' : 'Restoring your local progress…'}
      </p>
    </main>
  );
}

export function FollowUpScreen() {
  const {
    content,
    session,
    ready,
    locale,
    navigator,
    switchLocale,
    answerFollowUp,
  } = useAssessment();
  const required = useMemo(() => {
    if (!session) return null;
    try {
      return requiredFollowUps(content, session);
    } catch (error) {
      if (error instanceof IncompleteAssessmentError) return null;
      throw error;
    }
  }, [content, session]);
  const currentDimension = required?.find(
    (dimension) => session?.followUpAnswers[dimension] === undefined,
  );

  useEffect(() => {
    if (session && required && !currentDimension) navigator.replace('/calculating');
  }, [currentDimension, navigator, required, session]);

  if (!ready) return restoringMessage(locale);
  if (!session || required === null) return incompleteMessage(locale, navigator);
  if (!currentDimension) return null;

  const prompt = content.followUps.find(
    (candidate) => candidate.active && candidate.dimension === currentDimension,
  );
  if (!prompt) return incompleteMessage(locale, navigator);
  const currentNumber = required.findIndex((dimension) => dimension === currentDimension) + 1;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center gap-6 px-5 py-8 sm:px-8">
      <div className="flex justify-end"><LanguageSwitch locale={locale} onChange={switchLocale} /></div>
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--ink-muted)]">
        {currentNumber} / {required.length}
      </p>
      <section className="space-y-6 rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-white/35 p-6 shadow-[6px_6px_0_var(--ink)] sm:p-9">
        <h1 className="text-3xl font-black">{locale === 'zh-CN' ? '还差一点点' : 'One more detail'}</h1>
        <p className="text-xl font-semibold leading-relaxed">{resolveText(prompt.prompt, locale)}</p>
        <div className="grid gap-4">
          <CalmButton fullWidth variant="secondary" className="justify-start text-left" onClick={() => answerFollowUp(currentDimension, 'A')}>
            <span aria-hidden="true" className="mr-3 rounded-full bg-[var(--sage)] px-3 py-1">A</span>
            {resolveText(prompt.optionA, locale)}
          </CalmButton>
          <CalmButton fullWidth variant="secondary" className="justify-start text-left" onClick={() => answerFollowUp(currentDimension, 'B')}>
            <span aria-hidden="true" className="mr-3 rounded-full bg-[var(--mist-blue)] px-3 py-1">B</span>
            {resolveText(prompt.optionB, locale)}
          </CalmButton>
        </div>
      </section>
      <p className="text-center text-sm text-[var(--ink-muted)]">
        {locale === 'zh-CN' ? '选择更接近真实情况的一项。' : 'Choose the option closer to what you would really do.'}
      </p>
    </main>
  );
}

function browserResultStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export interface CalculatingScreenProps {
  resultStorage?: Storage | null;
  delayMs?: number;
}

export function CalculatingScreen({
  resultStorage,
  delayMs = 1_200,
}: CalculatingScreenProps) {
  const { content, session, ready, locale, navigator } = useAssessment();
  const contentFingerprint = useMemo(() => createContentFingerprint(content), [content]);
  const navigated = useRef(false);
  const result = useMemo(() => {
    if (!session) return null;
    try {
      return calculateTestResult(
        content.questions,
        session.answers,
        session.followUpAnswers,
        content.settings,
      );
    } catch (error) {
      if (error instanceof IncompleteAssessmentError) return null;
      throw error;
    }
  }, [content.questions, content.settings, session]);

  const goToResult = useCallback(() => {
    if (!result || navigated.current) return;
    navigated.current = true;
    navigator.replace(`/result/${result.code}`);
  }, [navigator, result]);

  useEffect(() => {
    if (!session || !result) return;
    const storage = resultStorage === undefined ? browserResultStorage() : resultStorage;
    const scores = calculateDimensionAverages(content.questions, session.answers);
    const snapshot: AssessmentResultSnapshot = {
      sessionId: session.id,
      testVersion: session.testVersion,
      questionVersion: session.questionVersion,
      scoringVersion: session.scoringVersion,
      contentFingerprint,
      locale,
      answers: session.answers,
      followUpAnswers: session.followUpAnswers,
      scores,
      result,
      createdAt: new Date().toISOString(),
    };
    try {
      storage?.setItem(RESULT_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Navigation remains available when persistent browser storage is unavailable.
    }

    const timeout = window.setTimeout(goToResult, Math.max(0, Math.min(delayMs, 1_200)));
    return () => window.clearTimeout(timeout);
  }, [content.questions, contentFingerprint, delayMs, goToResult, locale, result, resultStorage, session]);

  if (!ready) return restoringMessage(locale);
  if (!session || !result) return incompleteMessage(locale, navigator);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center gap-7 px-5 text-center">
      <div aria-hidden="true" className="calm-loader relative h-28 w-28 rounded-full border-2 border-[var(--ink)] bg-[var(--mist-blue)]">
        <span className="absolute inset-5 rounded-full border-2 border-[var(--ink)] bg-[var(--soft-yellow)]" />
      </div>
      <div role="status" aria-live="polite" className="space-y-2">
        <h1 className="text-3xl font-black">{locale === 'zh-CN' ? '正在整理你的保存模式' : 'Arranging your saving style'}</h1>
        <p className="text-[var(--ink-muted)]">{locale === 'zh-CN' ? '答案已经在这台设备上完成计算。' : 'Your answers have already been calculated on this device.'}</p>
      </div>
      <CalmButton variant="quiet" onClick={goToResult}>
        {locale === 'zh-CN' ? '跳过等待' : 'Skip the wait'}
      </CalmButton>
    </main>
  );
}
