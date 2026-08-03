import { AssessmentRoute } from '@/src/features/assessment/assessment-routes';
import { loadRequestContent } from '@/src/content/load-request-content';

export default async function CalculatingPage() {
  const { content, locale } = await loadRequestContent();
  return <AssessmentRoute view="calculating" initialLocale={locale} content={content} />;
}
