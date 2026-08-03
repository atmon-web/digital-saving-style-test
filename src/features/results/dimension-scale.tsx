import type { Dimension, Locale } from '@/src/domain/types';

const DIMENSION_COPY = {
  collection: {
    'zh-CN': { label: '收集', start: '精选收集', end: '广泛收集' },
    'en-GB': { label: 'Collecting', start: 'Selective', end: 'Expansive' },
  },
  organization: {
    'zh-CN': { label: '整理', start: '随手放置', end: '系统整理' },
    'en-GB': { label: 'Organising', start: 'Loose placement', end: 'Structured' },
  },
  retention: {
    'zh-CN': { label: '留存', start: '及时清理', end: '长期留存' },
    'en-GB': { label: 'Retaining', start: 'Timely clearing', end: 'Long-term keeping' },
  },
  revisiting: {
    'zh-CN': { label: '重访', start: '偶尔回看', end: '经常重访' },
    'en-GB': { label: 'Revisiting', start: 'Occasional return', end: 'Frequent return' },
  },
} as const satisfies Record<Dimension, Record<Locale, {
  label: string;
  start: string;
  end: string;
}>>;

export interface DimensionScaleProps {
  dimension: Dimension;
  percentage: number;
  locale: Locale;
}

export function getDimensionCopy(dimension: Dimension, locale: Locale) {
  return DIMENSION_COPY[dimension][locale];
}

export function DimensionScale({ dimension, percentage, locale }: DimensionScaleProps) {
  const copy = getDimensionCopy(dimension, locale);

  return (
    <div className="space-y-2 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-4">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-bold">{copy.label}</h3>
        <output className="font-black tabular-nums" aria-label={`${copy.label} ${percentage}%`}>
          {percentage}%
        </output>
      </div>
      <meter
        className="result-meter h-5 w-full"
        min="0"
        max="100"
        value={percentage}
        aria-label={copy.label}
        aria-valuenow={percentage}
      >
        {percentage}%
      </meter>
      <div className="flex justify-between gap-4 text-xs font-semibold text-[var(--ink-muted)]">
        <span>{copy.start}</span>
        <span className="text-right">{copy.end}</span>
      </div>
    </div>
  );
}
