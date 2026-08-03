'use client';

import { useState } from 'react';

import type { Locale, LocalizedText } from '@/src/domain/types';

import {
  publishAssessmentVersion,
  saveSettingsDraft,
  type SettingsActionState,
} from './actions';

export interface AdminSettings {
  homeTitle: LocalizedText;
  homeDescription: LocalizedText;
  disclaimer: LocalizedText;
  resultCardSiteName: LocalizedText;
  lowerThreshold: number;
  upperThreshold: number;
  dynamicFollowUpEnabled: boolean;
  anonymousCollectionEnabled: boolean;
  maintenanceMode: boolean;
  defaultLocale: Locale;
  testVersion: string;
  questionVersion: string;
  scoringVersion: string;
}

export type SettingsAction = (
  previous: SettingsActionState | null,
  formData: FormData,
) => Promise<SettingsActionState>;

type Language = keyof LocalizedText;
type CopyField = 'homeTitle' | 'homeDescription' | 'disclaimer' | 'resultCardSiteName';

export function SettingsForm({
  settings: initialSettings,
  publishedSettings,
  saveAction = saveSettingsDraft,
  publishAction = publishAssessmentVersion,
}: {
  settings: AdminSettings;
  publishedSettings: AdminSettings;
  saveAction?: SettingsAction;
  publishAction?: SettingsAction;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [language, setLanguage] = useState<Language>('zhCN');
  const [acknowledged, setAcknowledged] = useState(false);
  const [pending, setPending] = useState<'save' | 'publish' | null>(null);
  const [state, setState] = useState<SettingsActionState | null>(null);
  const scoringChanged = settings.lowerThreshold !== publishedSettings.lowerThreshold
    || settings.upperThreshold !== publishedSettings.upperThreshold
    || settings.dynamicFollowUpEnabled !== publishedSettings.dynamicFollowUpEnabled;
  const dynamicUnsafe = !settings.dynamicFollowUpEnabled
    && Array.from({ length: 25 }, (_, index) => (index + 6) / 6)
      .some((average) => average > settings.lowerThreshold && average < settings.upperThreshold);
  const thresholdsInvalid = settings.lowerThreshold < 1
    || settings.upperThreshold > 5
    || settings.lowerThreshold >= settings.upperThreshold;
  const canPublish = !thresholdsInvalid && !dynamicUnsafe && (!scoringChanged || acknowledged);

  function updateCopy(field: CopyField, locale: Language, value: string) {
    setSettings((current) => ({
      ...current,
      [field]: { ...current[field], [locale]: value },
    }));
  }

  function formData(publish: boolean): FormData {
    const form = new FormData();
    const values: Record<string, string> = {
      homeTitleZhCN: settings.homeTitle.zhCN,
      homeTitleEnGB: settings.homeTitle.enGB,
      homeDescriptionZhCN: settings.homeDescription.zhCN,
      homeDescriptionEnGB: settings.homeDescription.enGB,
      disclaimerZhCN: settings.disclaimer.zhCN,
      disclaimerEnGB: settings.disclaimer.enGB,
      resultCardSiteNameZhCN: settings.resultCardSiteName.zhCN,
      resultCardSiteNameEnGB: settings.resultCardSiteName.enGB,
      lowerThreshold: String(settings.lowerThreshold),
      upperThreshold: String(settings.upperThreshold),
      currentLowerThreshold: String(publishedSettings.lowerThreshold),
      currentUpperThreshold: String(publishedSettings.upperThreshold),
      currentDynamicFollowUpEnabled: String(publishedSettings.dynamicFollowUpEnabled),
      dynamicFollowUpEnabled: String(settings.dynamicFollowUpEnabled),
      anonymousCollectionEnabled: String(settings.anonymousCollectionEnabled),
      maintenanceMode: String(settings.maintenanceMode),
      defaultLocale: settings.defaultLocale,
      testVersion: settings.testVersion,
      questionVersion: settings.questionVersion,
      scoringVersion: settings.scoringVersion,
      currentScoringVersion: publishedSettings.scoringVersion,
      currentQuestionVersion: publishedSettings.questionVersion,
      currentTestVersion: publishedSettings.testVersion,
      acknowledgeScoringChange: String(acknowledged),
      acknowledgeCompletePublication: String(publish),
    };
    for (const [name, value] of Object.entries(values)) form.set(name, value);
    return form;
  }

  async function submit(kind: 'save' | 'publish') {
    if (pending || (kind === 'publish' && !canPublish)) return;
    setPending(kind);
    try {
      const action = kind === 'save' ? saveAction : publishAction;
      setState(await action(state, formData(kind === 'publish')));
    } catch {
      setState({ status: 'error', message: 'An unexpected error occurred. Your edits remain in the form.' });
    } finally {
      setPending(null);
    }
  }

  const languageLabel = language === 'zhCN' ? 'Chinese' : 'English';
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <form className="space-y-7" onSubmit={(event) => { event.preventDefault(); void submit('save'); }}>
        <header>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">Assessment settings</p>
          <h1 className="mt-2 text-3xl font-bold">Copy, scoring and release controls</h1>
        </header>
        <div role="tablist" aria-label="Settings language">
          <button aria-selected={language === 'zhCN'} onClick={() => setLanguage('zhCN')} role="tab" type="button">Chinese settings</button>
          <button aria-selected={language === 'enGB'} onClick={() => setLanguage('enGB')} role="tab" type="button">English settings</button>
        </div>
        <section className="grid gap-4 rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5">
          {([
            ['homeTitle', 'homepage title'],
            ['homeDescription', 'homepage description'],
            ['disclaimer', 'disclaimer'],
            ['resultCardSiteName', 'result-card site name'],
          ] as const).map(([field, label]) => (
            <label className="grid gap-2 font-semibold" key={field}>
              {languageLabel} {label}
              <textarea
                aria-label={`${languageLabel} ${label}`}
                className="min-h-20 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-3"
                onChange={(event) => updateCopy(field, language, event.target.value)}
                required
                value={settings[field][language]}
              />
            </label>
          ))}
        </section>
        <section className="grid gap-4 rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5 sm:grid-cols-2">
          <label className="grid gap-2 font-semibold">Lower threshold<input aria-label="Lower threshold" min="1" max="5" step="0.01" type="number" value={settings.lowerThreshold} onChange={(event) => setSettings({ ...settings, lowerThreshold: Number(event.target.value) })} /></label>
          <label className="grid gap-2 font-semibold">Upper threshold<input aria-label="Upper threshold" min="1" max="5" step="0.01" type="number" value={settings.upperThreshold} onChange={(event) => setSettings({ ...settings, upperThreshold: Number(event.target.value) })} /></label>
          <label className="grid gap-2 font-semibold">Test version<input aria-label="Test version" value={settings.testVersion} onChange={(event) => setSettings({ ...settings, testVersion: event.target.value })} /></label>
          <label className="grid gap-2 font-semibold">Question version<input aria-label="Question version" value={settings.questionVersion} onChange={(event) => setSettings({ ...settings, questionVersion: event.target.value })} /></label>
          <label className="grid gap-2 font-semibold">Scoring version<input aria-label="Scoring version" value={settings.scoringVersion} onChange={(event) => setSettings({ ...settings, scoringVersion: event.target.value })} /></label>
          <label className="grid gap-2 font-semibold">Default language<select aria-label="Default language" value={settings.defaultLocale} onChange={(event) => setSettings({ ...settings, defaultLocale: event.target.value as Locale })}><option value="zh-CN">Chinese</option><option value="en-GB">English</option></select></label>
          {([
            ['dynamicFollowUpEnabled', 'Enable dynamic follow-ups'],
            ['anonymousCollectionEnabled', 'Enable anonymous collection'],
            ['maintenanceMode', 'Enable maintenance mode'],
          ] as const).map(([field, label]) => <label className="flex items-center gap-3 font-semibold" key={field}><input checked={settings[field]} onChange={(event) => setSettings({ ...settings, [field]: event.target.checked })} type="checkbox" />{label}</label>)}
        </section>
        {scoringChanged ? (
          <label className="flex items-start gap-3 rounded-[var(--radius-sm)] bg-[var(--soft-yellow)] p-4 font-semibold">
            <input aria-label="评分规则变化可能影响不同版本结果的可比较性。" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} type="checkbox" />
            评分规则变化可能影响不同版本结果的可比较性。
          </label>
        ) : null}
        {dynamicUnsafe ? <p role="alert">Dynamic follow-ups cannot be disabled because an attainable average would have no tie-break.</p> : null}
        {state ? <p role={state.status === 'success' ? 'status' : 'alert'}>{state.message}</p> : null}
        <div className="flex flex-wrap gap-3">
          <button disabled={pending !== null || thresholdsInvalid || dynamicUnsafe} type="submit">{pending === 'save' ? 'Saving…' : 'Save settings draft'}</button>
          <button disabled={pending !== null || !canPublish} onClick={() => void submit('publish')} type="button">{pending === 'publish' ? 'Publishing…' : 'Publish complete version'}</button>
        </div>
      </form>
      <aside aria-label="Homepage preview" className="h-fit rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6" role="region">
        <p className="text-xs font-semibold uppercase tracking-[0.15em]">Homepage preview</p>
        <h2 className="mt-4 text-2xl font-black">{settings.homeTitle[language]}</h2>
        <p className="mt-3">{settings.homeDescription[language]}</p>
        <p className="mt-4 text-sm font-semibold">{settings.disclaimer[language]}</p>
      </aside>
    </div>
  );
}
