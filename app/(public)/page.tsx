import { AssessmentRoute } from '@/src/features/assessment/assessment-routes';
import { readRequestLocale } from '@/src/lib/i18n/request-locale';

export default async function HomePage() {
  return <AssessmentRoute view="home" initialLocale={await readRequestLocale()} />;
}
