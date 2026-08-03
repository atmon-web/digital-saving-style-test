import { AssessmentRoute } from '@/src/features/assessment/assessment-routes';
import { loadRequestContent } from '@/src/content/load-request-content';

export default async function FollowUpPage() {
  const { content, locale } = await loadRequestContent();
  return <AssessmentRoute view="follow-up" initialLocale={locale} content={content} />;
}
