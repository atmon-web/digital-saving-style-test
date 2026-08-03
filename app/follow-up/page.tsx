import { AssessmentRoute } from '@/src/features/assessment/assessment-routes';
import { loadPublicContent } from '@/src/content/load-public-content';
import { readRequestLocale } from '@/src/lib/i18n/request-locale';

export default async function FollowUpPage() {
  const locale = await readRequestLocale();
  const content = await loadPublicContent(locale);
  return <AssessmentRoute view="follow-up" initialLocale={locale} content={content} />;
}
