import { AssessmentRoute } from '@/src/features/assessment/assessment-routes';
import { loadRequestContent } from '@/src/content/load-request-content';

export default async function HomePage() {
  const { content, locale } = await loadRequestContent();
  return <AssessmentRoute view="home" initialLocale={locale} content={content} />;
}
