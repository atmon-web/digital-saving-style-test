import { AssessmentRoute } from '@/src/features/assessment/assessment-routes';
import { readRequestLocale } from '@/src/lib/i18n/request-locale';

export default async function TestPage() {
  return <AssessmentRoute view="test" initialLocale={await readRequestLocale()} />;
}
