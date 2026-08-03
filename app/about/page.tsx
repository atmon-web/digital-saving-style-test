import { AboutRoute } from '@/src/features/assessment/assessment-routes';
import { readRequestLocale } from '@/src/lib/i18n/request-locale';

export default async function AboutPage() {
  return <AboutRoute initialLocale={await readRequestLocale()} />;
}
