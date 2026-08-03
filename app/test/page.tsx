import { AssessmentRoute } from '@/src/features/assessment/assessment-routes';
import { loadRequestContent } from '@/src/content/load-request-content';

export default async function TestPage() {
  const { content, locale } = await loadRequestContent();
  return <AssessmentRoute view="test" initialLocale={locale} content={content} />;
}
