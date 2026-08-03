import { CalmButton } from '@/src/components/ui/calm-button';
import type { Locale } from '@/src/domain/types';

export interface AssessmentNavProps {
  locale: Locale;
  canGoBack: boolean;
  canGoNext: boolean;
  isLast: boolean;
  onBack: () => void;
  onNext: () => void;
}

export function AssessmentNav({
  locale,
  canGoBack,
  canGoNext,
  isLast,
  onBack,
  onNext,
}: AssessmentNavProps) {
  return (
    <nav aria-label={locale === 'zh-CN' ? '题目导航' : 'Question navigation'} className="flex items-center justify-between gap-3">
      <CalmButton variant="secondary" disabled={!canGoBack} onClick={onBack}>
        {locale === 'zh-CN' ? '上一题' : 'Previous'}
      </CalmButton>
      <CalmButton disabled={!canGoNext} onClick={onNext}>
        {locale === 'zh-CN'
          ? (isLast ? '完成题目' : '下一题')
          : (isLast ? 'Finish questions' : 'Next')}
      </CalmButton>
    </nav>
  );
}
