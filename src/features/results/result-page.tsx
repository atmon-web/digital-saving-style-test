'use client';

import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { z } from 'zod';

import { CalmButton } from '@/src/components/ui/calm-button';
import { LanguageSwitch } from '@/src/components/ui/language-switch';
import { createContentFingerprint } from '@/src/content/fingerprint';
import { seedContent } from '@/src/content/seed';
import {
  answerValueSchema,
  dimensionSchema,
  localeSchema,
  resultCodeSchema,
  sideSchema,
  type Dimension,
  type Locale,
  type ResultCode,
  type SavingProfile,
  type SeedContent,
} from '@/src/domain/types';
import {
  classifyAverage,
  generateResultCode,
  getNeighbourCode,
  resolveDimension,
  type TestResult,
} from '@/src/domain/scoring';
import { RESULT_SNAPSHOT_STORAGE_KEY } from '@/src/features/assessment/assessment-provider';
import {
  generateShareImage,
  type ShareImageDelivery,
  type ShareImageResult,
} from '@/src/features/share-card/generate-share-image';
import { ShareCard } from '@/src/features/share-card/share-card';
import { writeLocale } from '@/src/lib/i18n';

import { DimensionScale } from './dimension-scale';
import { AnonymousConsent } from './anonymous-consent';
import { NeighbourCard } from './neighbour-card';
import { ProfileHero } from './profile-hero';
import {
  anonymousResultDraftSchema,
  type AnonymousResultDraft,
} from './submit-anonymous-result';

const DIMENSIONS = [
  'collection',
  'organization',
  'retention',
  'revisiting',
] as const satisfies readonly Dimension[];

const resolvedDimensionSchema = z.object({
  average: z.number().finite().min(1).max(5),
  side: sideSchema,
  percentage: z.number().finite().min(0).max(100),
  usedFollowUp: z.boolean(),
}).strict();

const resultSnapshotSchema = z.object({
  sessionId: z.string().trim().min(1),
  testVersion: z.string().trim().min(1),
  questionVersion: z.string().trim().min(1),
  scoringVersion: z.string().trim().min(1),
  contentFingerprint: z.string().trim().min(1),
  locale: localeSchema,
  answers: z.record(z.string(), answerValueSchema).optional(),
  followUpAnswers: z.partialRecord(dimensionSchema, sideSchema).optional(),
  scores: z.object({
    collection: z.number().finite().min(1).max(5),
    organization: z.number().finite().min(1).max(5),
    retention: z.number().finite().min(1).max(5),
    revisiting: z.number().finite().min(1).max(5),
  }).strict().optional(),
  result: z.object({
    code: resultCodeSchema,
    neighbourCode: resultCodeSchema,
    dimensions: z.object({
      collection: resolvedDimensionSchema,
      organization: resolvedDimensionSchema,
      retention: resolvedDimensionSchema,
      revisiting: resolvedDimensionSchema,
    }).strict(),
  }).strict(),
  createdAt: z.string().datetime(),
}).strict();

interface LocalResult {
  result: TestResult;
  anonymousDraft: AnonymousResultDraft | null;
}

function parseLocalResult(
  raw: string | null,
  resultCode: ResultCode,
  content: SeedContent,
): LocalResult | null {
  if (!raw) return null;
  try {
    const parsed = resultSnapshotSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const snapshot = parsed.data;
    if (
      snapshot.testVersion !== content.settings.testVersion
      || snapshot.questionVersion !== content.settings.questionVersion
      || snapshot.scoringVersion !== content.settings.scoringVersion
      || snapshot.contentFingerprint !== createContentFingerprint(content)
      || snapshot.result.code !== resultCode
    ) {
      return null;
    }
    const dimensions = snapshot.result.dimensions;
    for (const dimension of DIMENSIONS) {
      const stored = dimensions[dimension];
      const classification = classifyAverage(stored.average, content.settings);
      const canonical = resolveDimension(
        stored.average,
        classification.needsFollowUp ? stored.side : undefined,
        content.settings,
      );
      if (
        stored.side !== canonical.side
        || stored.percentage !== canonical.percentage
        || stored.usedFollowUp !== canonical.usedFollowUp
      ) return null;
    }
    const generatedCode = generateResultCode(Object.fromEntries(DIMENSIONS.map(
      (dimension) => [dimension, dimensions[dimension].side],
    )) as Record<Dimension, 'A' | 'B'>);
    if (generatedCode !== snapshot.result.code) return null;

    const percentages = Object.fromEntries(DIMENSIONS.map(
      (dimension) => [dimension, dimensions[dimension].percentage],
    )) as Record<Dimension, number>;
    const neighbourCode = getNeighbourCode(resultCode, percentages);
    if (snapshot.result.neighbourCode !== neighbourCode) return null;
    const result: TestResult = {
      code: resultCode,
      neighbourCode,
      dimensions,
    };
    const anonymousDraft = anonymousResultDraftSchema.safeParse({
      testVersion: snapshot.testVersion,
      questionVersion: snapshot.questionVersion,
      scoringVersion: snapshot.scoringVersion,
      language: snapshot.locale,
      answers: snapshot.answers,
      followUpAnswers: snapshot.followUpAnswers,
      scores: snapshot.scores,
      resultCode: snapshot.result.code,
    });
    return { result, anonymousDraft: anonymousDraft.success ? anonymousDraft.data : null };
  } catch {
    return null;
  }
}

function browserResultStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function useLocalResult(
  resultCode: ResultCode,
  content: SeedContent,
  providedStorage?: Storage | null,
): LocalResult | null {
  const readSnapshot = useCallback(() => {
    const storage = providedStorage === undefined ? browserResultStorage() : providedStorage;
    try {
      return storage?.getItem(RESULT_SNAPSHOT_STORAGE_KEY) ?? null;
    } catch {
      return null;
    }
  }, [providedStorage]);
  const subscribe = useCallback((notify: () => void) => {
    if (providedStorage !== undefined || typeof window === 'undefined') return () => {};
    const handleStorage = (event: StorageEvent) => {
      if (event.key === RESULT_SNAPSHOT_STORAGE_KEY) notify();
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [providedStorage]);
  const raw = useSyncExternalStore(subscribe, readSnapshot, () => null);
  return useMemo(
    () => parseLocalResult(raw, resultCode, content),
    [raw, resultCode, content],
  );
}

export interface ResultPageProps {
  content?: SeedContent;
  resultCode: string;
  initialLocale: Locale;
  resultStorage?: Storage | null;
  shareImage?: typeof generateShareImage;
  previewPercentages?: Record<Dimension, number>;
  previewLabel?: string;
}

function FriendlyNotFound({ locale }: { locale: Locale }) {
  return (
    <main className="mx-auto flex min-h-[75vh] w-full max-w-xl flex-col items-center justify-center gap-5 px-5 text-center">
      <h1 className="text-4xl font-black">
        {locale === 'zh-CN' ? '没有找到这个结果' : 'We could not find that result'}
      </h1>
      <p className="text-lg text-[var(--ink-muted)]">
        {locale === 'zh-CN'
          ? '这个链接可能不完整。你仍然可以从首页开始探索。'
          : 'The link may be incomplete. You can still begin the exploration from the start.'}
      </p>
      <Link href="/" className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4">
        {locale === 'zh-CN' ? '返回首页' : 'Back to the start'}
      </Link>
    </main>
  );
}

function ProfileDetails({
  locale,
  profile,
}: {
  locale: Locale;
  profile: SavingProfile;
}) {
  const strengths = locale === 'zh-CN' ? profile.strengths.zhCN : profile.strengths.enGB;
  const challenges = locale === 'zh-CN' ? profile.challenges.zhCN : profile.challenges.enGB;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section aria-label={locale === 'zh-CN' ? '你的优势' : 'Your strengths'} className="rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--sage)] p-6">
        <h2 className="text-2xl font-black">{locale === 'zh-CN' ? '你的优势' : 'Your strengths'}</h2>
        <ul className="mt-4 list-disc space-y-3 pl-6 text-lg font-semibold">
          {strengths.slice(0, 2).map((strength) => <li key={strength}>{strength}</li>)}
        </ul>
      </section>
      <section aria-label={locale === 'zh-CN' ? '可能的挑战' : 'Possible challenges'} className="rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--soft-yellow)] p-6">
        <h2 className="text-2xl font-black">{locale === 'zh-CN' ? '可能的挑战' : 'Possible challenges'}</h2>
        <ul className="mt-4 list-disc space-y-3 pl-6 text-lg font-semibold">
          {challenges.slice(0, 2).map((challenge) => <li key={challenge}>{challenge}</li>)}
        </ul>
      </section>
      <section
        aria-label={locale === 'zh-CN' ? '你的数字礼仪小建议' : 'Your Digital Etiquette Tip'}
        className="rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 lg:col-span-2"
      >
        <h2 className="text-2xl font-black">
          {locale === 'zh-CN' ? '你的数字礼仪小建议' : 'Your Digital Etiquette Tip'}
        </h2>
        <p className="mt-3 leading-relaxed text-[var(--ink-muted)]">
          {locale === 'zh-CN'
            ? '这些建议不是要求用户变成另一种类型，而是帮助每一种保存方式更照顾未来的自己、共同使用文件的人，以及不必要的数字存储。'
            : 'These suggestions are not about changing your saving style. They are small ways to help you care for your future self, share digital files more thoughtfully, and avoid unnecessary digital storage.'}
        </p>
        <p className="mt-4 text-lg leading-relaxed">
          {locale === 'zh-CN' ? profile.advice.zhCN : profile.advice.enGB}
        </p>
      </section>
    </div>
  );
}

export function ResultPage({
  content = seedContent,
  resultCode,
  initialLocale,
  resultStorage,
  shareImage = generateShareImage,
  previewPercentages,
  previewLabel,
}: ResultPageProps) {
  const [locale, setLocale] = useState(initialLocale);
  const parsedCode = resultCodeSchema.safeParse(resultCode);

  if (!parsedCode.success) return <FriendlyNotFound locale={locale} />;
  return (
    <ValidResultPage
      content={content}
      resultCode={parsedCode.data}
      locale={locale}
      onLocaleChange={(nextLocale) => {
        setLocale(nextLocale);
        writeLocale(nextLocale);
      }}
      resultStorage={resultStorage}
      shareImage={shareImage}
      previewPercentages={previewPercentages}
      previewLabel={previewLabel}
    />
  );
}

function ValidResultPage({
  content,
  resultCode,
  locale,
  onLocaleChange,
  resultStorage,
  shareImage,
  previewPercentages,
  previewLabel,
}: {
  content: SeedContent;
  resultCode: ResultCode;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  resultStorage?: Storage | null;
  shareImage: typeof generateShareImage;
  previewPercentages?: Record<Dimension, number>;
  previewLabel?: string;
}) {
  const localResult = useLocalResult(resultCode, content, resultStorage);
  const result = useMemo<TestResult | null>(() => {
    if (!previewPercentages) return localResult?.result ?? null;
    return {
      code: resultCode,
      neighbourCode: getNeighbourCode(resultCode, previewPercentages),
      dimensions: Object.fromEntries(DIMENSIONS.map((dimension, index) => [dimension, {
        average: 1 + (previewPercentages[dimension] / 25),
        side: resultCode[index] as 'A' | 'B',
        percentage: previewPercentages[dimension],
        usedFollowUp: false,
      }])) as TestResult['dimensions'],
    };
  }, [localResult, previewPercentages, resultCode]);
  const profile = content.profiles.find((candidate) => candidate.code === resultCode)!;
  const neighbour = result
    ? content.profiles.find((candidate) => candidate.code === result.neighbourCode)
    : undefined;
  const shareCardRef = useRef<HTMLElement | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareResult, setShareResult] = useState<ShareImageResult | null>(null);

  const percentages = result
    ? Object.fromEntries(DIMENSIONS.map(
      (dimension) => [dimension, result.dimensions[dimension].percentage],
    )) as Record<Dimension, number>
    : null;

  async function createShareImage(delivery: ShareImageDelivery = 'auto'): Promise<void> {
    if (!shareCardRef.current || sharing) return;
    setSharing(true);
    setShareResult(null);
    try {
      setShareResult(await shareImage(shareCardRef.current, locale, { delivery }));
    } catch {
      setShareResult({
        ok: false,
        retryable: true,
        failure: 'generation',
        errorMessage: locale === 'zh-CN'
          ? '结果图生成失败。请重试。'
          : 'The result image could not be created. Please try again.',
      });
    } finally {
      setSharing(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-5 py-7 sm:px-8 sm:py-12">
      {previewLabel ? (
        <aside className="rounded-[var(--radius-md)] border-2 border-[var(--warning)] bg-[var(--soft-yellow)]/30 p-4 text-center font-bold" role="status">
          {previewLabel}
        </aside>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">
          {locale === 'zh-CN' ? '返回首页' : 'Back to the start'}
        </Link>
        <LanguageSwitch locale={locale} onChange={onLocaleChange} />
      </div>

      <ProfileHero profile={profile} locale={locale} />

      {result ? (
        <section className="space-y-5" aria-labelledby="position-heading">
          <div className="space-y-2">
            <h2 id="position-heading" className="text-3xl font-black">
              {locale === 'zh-CN' ? '你在四个维度上的位置' : 'Your position across four dimensions'}
            </h2>
            <p className="text-[var(--ink-muted)]">
              {locale === 'zh-CN'
                ? '两端只是不同的中性行为倾向。'
                : 'Both ends describe different neutral tendencies.'}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {DIMENSIONS.map((dimension) => (
              <DimensionScale
                key={dimension}
                dimension={dimension}
                percentage={result.dimensions[dimension].percentage}
                locale={locale}
              />
            ))}
          </div>
        </section>
      ) : (
        <aside className="rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--mist-blue)] p-6 text-center">
          <h2 className="text-2xl font-black">
            {locale === 'zh-CN'
              ? '完成测试以查看你的具体位置'
              : 'Complete the assessment to see your exact position'}
          </h2>
          <p className="mt-2 text-[var(--ink-muted)]">
            {locale === 'zh-CN'
              ? '这个类型页面可以分享，但只有本机完成的结果会显示四个维度。'
              : 'This style page can be shared, but the four dimensions appear only for a result completed on this device.'}
          </p>
        </aside>
      )}

      <ProfileDetails locale={locale} profile={profile} />
      {neighbour && <NeighbourCard profile={neighbour} locale={locale} />}

      {!previewPercentages && localResult?.anonymousDraft && (
        <AnonymousConsent
          enabled={content.settings.anonymousCollectionEnabled}
          locale={locale}
          draft={{ ...localResult.anonymousDraft, language: locale }}
        />
      )}

      {percentages && (
        <section className="space-y-4 rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 text-center">
          <h2 className="text-2xl font-black">
            {locale === 'zh-CN' ? '保存这张结果卡' : 'Save this result card'}
          </h2>
          <p className="text-[var(--ink-muted)]">
            {locale === 'zh-CN'
              ? '图片只在你的浏览器里生成；答案不会上传。'
              : 'The image is created only in your browser; your answers are not uploaded.'}
          </p>
          <CalmButton onClick={() => createShareImage()} disabled={sharing}>
            {sharing
              ? (locale === 'zh-CN' ? '正在生成…' : 'Creating…')
              : (locale === 'zh-CN' ? '分享或下载结果图' : 'Share or download result image')}
          </CalmButton>
          {shareResult?.ok && (
            <p role="status" className="font-semibold text-[var(--ink-muted)]">
              {shareResult.method === 'share'
                ? (locale === 'zh-CN' ? '已打开系统分享。' : 'System sharing opened.')
                : (locale === 'zh-CN' ? '结果图已下载。' : 'Result image downloaded.')}
            </p>
          )}
          {shareResult && !shareResult.ok && (
            <div role="alert" className="space-y-3 rounded-[var(--radius-sm)] border-2 border-[var(--warning)] p-4">
              <p>{shareResult.errorMessage}</p>
              <div className="flex flex-wrap justify-center gap-3">
                <CalmButton
                  variant="secondary"
                  onClick={() => createShareImage(shareResult.failure === 'download' ? 'download' : 'auto')}
                  disabled={sharing}
                >
                  {shareResult.failure === 'share'
                    ? (locale === 'zh-CN' ? '重试分享' : 'Try sharing again')
                    : (locale === 'zh-CN' ? '重试' : 'Try again')}
                </CalmButton>
                {shareResult.failure === 'share' && (
                  <CalmButton onClick={() => createShareImage('download')} disabled={sharing}>
                    {locale === 'zh-CN' ? '下载图片' : 'Download image'}
                  </CalmButton>
                )}
              </div>
            </div>
          )}
          <div className="pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0" aria-hidden="true">
            <ShareCard
              ref={shareCardRef}
              profile={profile}
              locale={locale}
              percentages={percentages}
              siteName={content.settings.resultCardSiteName}
            />
          </div>
        </section>
      )}
    </main>
  );
}
