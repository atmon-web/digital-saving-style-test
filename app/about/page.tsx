import { AboutRoute } from '@/src/features/assessment/assessment-routes';
import { loadRequestContent } from '@/src/content/load-request-content';

export default async function AboutPage() {
  const { locale } = await loadRequestContent();
  return <AboutRoute initialLocale={locale} />;
}
