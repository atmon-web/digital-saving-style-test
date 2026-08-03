import { RESULT_CODES } from '@/src/domain/profile-mapping';
import type { ResultCode } from '@/src/domain/types';
import { loadPublicContent } from '@/src/content/load-public-content';
import { ResultPage } from '@/src/features/results/result-page';
import { readRequestLocale } from '@/src/lib/i18n/request-locale';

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
  const locale = await readRequestLocale();
  const content = await loadPublicContent(locale);
  return <ResultPage content={content} resultCode={validatedCode} initialLocale={locale} />;
}
