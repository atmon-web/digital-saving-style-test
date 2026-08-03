'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';

import { seedContent } from '@/src/content/seed';
import {
  AssessmentHomeScreen,
  AssessmentProvider,
  type AssessmentNavigator,
} from '@/src/features/assessment/assessment-provider';
import { readLocale } from '@/src/lib/i18n';

export default function HomePage() {
  const router = useRouter();
  const navigator = useMemo<AssessmentNavigator>(() => ({
    push: (path) => router.push(path),
    replace: (path) => router.replace(path),
  }), [router]);

  return (
    <AssessmentProvider
      content={seedContent}
      navigator={navigator}
      initialLocale={readLocale()}
      createSessionOnMount={false}
    >
      <AssessmentHomeScreen />
    </AssessmentProvider>
  );
}
