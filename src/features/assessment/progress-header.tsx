import type { Locale } from '@/src/domain/types';

export interface ProgressHeaderProps {
  current: number;
  total: number;
  locale: Locale;
}

export function ProgressHeader({ current, total, locale }: ProgressHeaderProps) {
  const label = locale === 'zh-CN' ? '测试进度' : 'Assessment progress';

  return (
    <header className="space-y-3">
      <div className="flex items-center justify-between gap-4 text-sm font-semibold text-[var(--ink-muted)]">
        <span>{locale === 'zh-CN' ? '你的保存模式' : 'Your saving style'}</span>
        <span aria-current="step">{current} / {total}</span>
      </div>
      <progress
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current}
        value={current}
        max={total}
        className="assessment-progress h-3 w-full overflow-hidden rounded-full border border-[var(--ink)] bg-[var(--surface)]"
      />
    </header>
  );
}
