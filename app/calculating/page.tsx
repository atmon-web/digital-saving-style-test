import { AssessmentRoute } from '@/src/features/assessment/assessment-routes';
import { loadPublicContent } from '@/src/content/load-public-content';
import { readRequestLocale } from '@/src/lib/i18n/request-locale';

export default async function CalculatingPage() {
  const locale = await readRequestLocale();
  const content = await loadPublicContent(locale);
  return <AssessmentRoute view="calculating" initialLocale={locale} content={content} />;
}
