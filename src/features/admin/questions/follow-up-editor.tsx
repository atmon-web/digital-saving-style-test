'use client';

import type { FollowUpQuestion, LocalizedText } from '@/src/domain/types';

type LocaleKey = keyof LocalizedText;
type CopyField = 'prompt' | 'optionA' | 'optionB';

export function FollowUpEditor({
  followUps,
  onChange,
}: {
  followUps: FollowUpQuestion[];
  onChange: (followUps: FollowUpQuestion[]) => void;
}) {
  function update(index: number, field: CopyField, locale: LocaleKey, value: string) {
    onChange(followUps.map((followUp, candidate) => candidate === index ? {
      ...followUp,
      [field]: { ...followUp[field], [locale]: value },
    } : followUp));
  }

  function setActive(index: number, active: boolean) {
    onChange(followUps.map((followUp, candidate) => candidate === index
      ? { ...followUp, active }
      : followUp));
  }

  return (
    <section className="space-y-4" aria-labelledby="follow-up-title">
      <h2 className="text-2xl font-bold" id="follow-up-title">Follow-up scenarios</h2>
      {followUps.map((followUp, index) => (
        <fieldset
          aria-label={`${followUp.dimension} follow-up`}
          className="grid gap-4 rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5"
          key={followUp.dimension}
        >
          <legend className="px-2 font-bold">{followUp.dimension}</legend>
          <label className="flex items-center gap-2 font-semibold">
            <input
              aria-label={`Enable ${followUp.dimension} follow-up`}
              checked={followUp.active}
              onChange={(event) => setActive(index, event.target.checked)}
              type="checkbox"
            />
            Enabled
          </label>
          {([
            ['prompt', 'prompt'], ['optionA', 'option A'], ['optionB', 'option B'],
          ] as const).flatMap(([field, label]) => ([
            ['zhCN', 'Chinese'], ['enGB', 'English'],
          ] as const).map(([locale, language]) => (
            <label className="grid gap-2 text-sm font-semibold" key={`${field}-${locale}`}>
              {followUp.dimension} {language} {label}
              <textarea
                aria-label={`${followUp.dimension} ${language} ${label}`}
                className="min-h-20 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-3"
                maxLength={1_000}
                onChange={(event) => update(index, field, locale, event.target.value)}
                required
                value={followUp[field][locale]}
              />
            </label>
          )))}
        </fieldset>
      ))}
    </section>
  );
}
