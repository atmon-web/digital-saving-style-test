import { RESULT_CODES } from '@/src/domain/profile-mapping';
import type { ResultCode } from '@/src/domain/types';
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
  return <ResultPage resultCode={validatedCode} initialLocale={await readRequestLocale()} />;
}
