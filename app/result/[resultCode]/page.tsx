import { RESULT_CODES } from '@/src/domain/profile-mapping';
import type { ResultCode } from '@/src/domain/types';
import { loadRequestContent } from '@/src/content/load-request-content';
import { ResultPage } from '@/src/features/results/result-page';

function isResultCode(value: string): value is ResultCode {
  return RESULT_CODES.includes(value as ResultCode);
}

export default async function ResultRoute({
  params,
}: {
  params: Promise<{ resultCode: string }>;
}) {
  const { resultCode } = await params;
  const validatedCode = isResultCode(resultCode) ? resultCode : '';
  const { content, locale } = await loadRequestContent();
  return <ResultPage content={content} resultCode={validatedCode} initialLocale={locale} />;
}
