import { AssessmentRoute } from '@/src/features/assessment/assessment-routes';
import { readRequestLocale } from '@/src/lib/i18n/request-locale';

export default async function CalculatingPage() {
  return <AssessmentRoute view="calculating" initialLocale={await readRequestLocale()} />;
}
