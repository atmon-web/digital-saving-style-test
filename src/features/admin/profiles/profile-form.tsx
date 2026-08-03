'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import type { SavingProfile } from '@/src/domain/types';

import {
  publishProfile,
  saveProfileDraft,
  type ProfileActionState,
} from './actions';
import { ImageUpload, type ProfileImageAction } from './image-upload';
import { PROFILE_TEXT_LIMITS } from './profile-schema';

export type ProfileFormAction = (
  previousState: ProfileActionState | null,
  formData: FormData,
) => Promise<ProfileActionState>;

interface ProfileFormProps {
  profile: SavingProfile;
  draftVersion?: string;
  imagePreviewUrl?: string;
  saveAction?: ProfileFormAction;
  publishAction?: ProfileFormAction;
  uploadAction?: ProfileImageAction;
}

type Language = 'zhCN' | 'enGB';
type ListField = 'strengths' | 'challenges';

const languageName: Record<Language, string> = { zhCN: 'Chinese', enGB: 'English' };

export function ProfileForm({
  profile,
  draftVersion,
  imagePreviewUrl,
  saveAction = saveProfileDraft,
  publishAction = publishProfile,
  uploadAction,
}: ProfileFormProps) {
  const [draft, setDraft] = useState(profile);
  const [version] = useState(() => profile.published ? (draftVersion ?? profile.version) : profile.version);
  const [language, setLanguage] = useState<Language>('zhCN');
  const [dirty, setDirty] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [pending, setPending] = useState<'save' | 'publish' | null>(null);
  const [state, setState] = useState<ProfileActionState | null>(null);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    const guardInternalNavigation = (event: MouseEvent) => {
      if (!dirty || event.defaultPrevented || event.button !== 0) return;
      const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(target instanceof HTMLAnchorElement) || target.target || target.hasAttribute('download')) return;
      const destination = new URL(target.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      if (!window.confirm('Discard unsaved profile changes?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener('click', guardInternalNavigation, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guardInternalNavigation, true);
    };
  }, [dirty]);

  const fields = useMemo(() => ({
    zhCN: {
      name: 'Chinese name', tagline: 'Chinese tagline', description: 'Chinese description',
      advice: 'Chinese advice', imageAlt: 'Chinese image alt text',
    },
    enGB: {
      name: 'English name', tagline: 'English tagline', description: 'English description',
      advice: 'English advice', imageAlt: 'English image alt text',
    },
  }), []);

  function updateText(
    field: 'name' | 'tagline' | 'description' | 'advice',
    locale: Language,
    value: string,
  ) {
    setDirty(true);
    setDraft((current) => ({
      ...current,
      [field]: { ...current[field], [locale]: value },
    }));
  }

  function updateList(field: ListField, locale: Language, values: string[]) {
    setDirty(true);
    setDraft((current) => ({
      ...current,
      [field]: { ...current[field], [locale]: values },
    }));
  }

  function makeFormData(): FormData {
    const formData = new FormData();
    formData.set('code', draft.code);
    formData.set('version', version);
    formData.set('sortOrder', String(draft.sortOrder));
    formData.set('nameZhCN', draft.name.zhCN);
    formData.set('nameEnGB', draft.name.enGB);
    formData.set('taglineZhCN', draft.tagline.zhCN);
    formData.set('taglineEnGB', draft.tagline.enGB);
    formData.set('descriptionZhCN', draft.description.zhCN);
    formData.set('descriptionEnGB', draft.description.enGB);
    draft.strengths.zhCN.forEach((value) => formData.append('strengthsZhCN', value));
    draft.strengths.enGB.forEach((value) => formData.append('strengthsEnGB', value));
    draft.challenges.zhCN.forEach((value) => formData.append('challengesZhCN', value));
    draft.challenges.enGB.forEach((value) => formData.append('challengesEnGB', value));
    formData.set('adviceZhCN', draft.advice.zhCN);
    formData.set('adviceEnGB', draft.advice.enGB);
    formData.set('imageAltZhCN', draft.image.alt.zhCN);
    formData.set('imageAltEnGB', draft.image.alt.enGB);
    formData.set('originalImagePath', draft.image.original);
    formData.set('optimizedImagePath', draft.image.optimized);
    return formData;
  }

  async function submit(action: 'save' | 'publish') {
    if (pending) return;
    setPending(action);
    const formData = makeFormData();
    if (action === 'publish') formData.set('acknowledgeCompleteVersion', String(acknowledged));
    try {
      const result = await (action === 'save' ? saveAction : publishAction)(null, formData);
      setState(result);
      if (result.status === 'success') setDirty(false);
    } catch {
      setState({ status: 'error', message: 'An unexpected error occurred. Your edits remain in the form.' });
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit('save');
        }}
      >
        <section className="rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 font-semibold">
              Profile code
              <input className="rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3" disabled value={draft.code} />
            </label>
            <label className="grid gap-2 font-semibold">
              Draft version
              <input
                className="rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-3"
                required
                readOnly
                value={version}
              />
            </label>
          </div>
        </section>

        <div aria-label="Profile language" className="flex gap-2" role="tablist">
          {(['zhCN', 'enGB'] as const).map((locale) => (
            <button
              aria-selected={language === locale}
              className="rounded-full border-2 border-[var(--ink)] px-5 py-2 font-semibold aria-selected:bg-[var(--mist-blue)]"
              key={locale}
              onClick={() => setLanguage(locale)}
              role="tab"
              type="button"
            >
              {languageName[locale]}
            </button>
          ))}
        </div>

        {(['zhCN', 'enGB'] as const).map((locale) => (
          <section className={language === locale ? 'space-y-5' : 'hidden'} key={locale} role="tabpanel">
            {(['name', 'tagline'] as const).map((field) => (
              <label className="grid gap-2 font-semibold" key={field}>
                {fields[locale][field]}
                <input
                  aria-label={fields[locale][field]}
                  className="rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-3"
                  onChange={(event) => updateText(field, locale, event.target.value)}
                  maxLength={field === 'name' ? PROFILE_TEXT_LIMITS.name : PROFILE_TEXT_LIMITS.tagline}
                  required
                  value={draft[field][locale]}
                />
              </label>
            ))}
            <label className="grid gap-2 font-semibold">
              {fields[locale].description}
              <textarea
                aria-label={fields[locale].description}
                className="min-h-40 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-3"
                onChange={(event) => updateText('description', locale, event.target.value)}
                maxLength={PROFILE_TEXT_LIMITS.description}
                required
                value={draft.description[locale]}
              />
            </label>
            {(['strengths', 'challenges'] as const).map((field) => {
              const singular = field === 'strengths' ? 'strength' : 'challenge';
              const values = draft[field][locale];
              const label = `${languageName[locale]} ${field}`;
              return (
                <fieldset className="space-y-3 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] p-4" key={field}>
                  <legend className="px-2 font-bold">{label}</legend>
                  <div>
                    {values.map((value, index) => (
                      <div className="mb-3 flex gap-2" key={`${field}-${locale}-${index}`}>
                        <input
                          aria-label={`${languageName[locale]} ${singular} ${index + 1}`}
                          className="min-w-0 flex-1 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-3"
                          onChange={(event) => updateList(field, locale, values.map((item, itemIndex) => itemIndex === index ? event.target.value : item))}
                          maxLength={PROFILE_TEXT_LIMITS.listItem}
                          required
                          value={value}
                        />
                        <button
                          aria-label={`Remove ${languageName[locale]} ${singular} ${index + 1}`}
                          className="rounded-full border-2 border-[var(--ink)] px-3 disabled:opacity-40"
                          disabled={values.length === 1}
                          onClick={() => updateList(field, locale, values.filter((_, itemIndex) => itemIndex !== index))}
                          type="button"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      aria-label={`Add ${languageName[locale]} ${singular}`}
                      className="rounded-full border-2 border-[var(--ink)] px-4 py-2 font-semibold"
                      disabled={values.length >= PROFILE_TEXT_LIMITS.listItems}
                      onClick={() => updateList(field, locale, [...values, ''])}
                      type="button"
                    >
                      Add {singular}
                    </button>
                  </div>
                </fieldset>
              );
            })}
            <label className="grid gap-2 font-semibold">
              {fields[locale].advice}
              <textarea
                aria-label={fields[locale].advice}
                className="min-h-28 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-3"
                onChange={(event) => updateText('advice', locale, event.target.value)}
                maxLength={PROFILE_TEXT_LIMITS.advice}
                required
                value={draft.advice[locale]}
              />
            </label>
            <label className="grid gap-2 font-semibold">
              {fields[locale].imageAlt}
              <input
                aria-label={fields[locale].imageAlt}
                className="rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-3"
                onChange={(event) => {
                  setDirty(true);
                  setDraft((current) => ({
                    ...current,
                    image: { ...current.image, alt: { ...current.image.alt, [locale]: event.target.value } },
                  }));
                }}
                maxLength={PROFILE_TEXT_LIMITS.imageAlt}
                required
                value={draft.image.alt[locale]}
              />
            </label>
          </section>
        ))}

        {state ? <p className="rounded-[var(--radius-sm)] bg-[var(--soft-yellow)]/25 p-4" role={state.status === 'success' ? 'status' : 'alert'}>{state.message}</p> : null}

        <section className="space-y-4 rounded-[var(--radius-md)] border-2 border-[var(--warning)] bg-[var(--soft-yellow)]/20 p-5">
          <h2 className="text-lg font-bold">Publication affects a complete version</h2>
          <p>Publishing publishes all 16 profiles atomically. It does not change scoring rules, questions or settings; confirm those versions separately before release.</p>
          <label className="flex items-start gap-3 font-semibold">
            <input
              checked={acknowledged}
              className="mt-1 size-5"
              onChange={(event) => setAcknowledged(event.target.checked)}
              type="checkbox"
            />
            I understand this publishes the complete profile version.
          </label>
        </section>

        <div className="flex flex-wrap gap-3">
          <button className="rounded-full border-2 border-[var(--ink)] bg-[var(--ink)] px-6 py-3 font-bold text-white disabled:opacity-50" disabled={pending !== null} type="submit">
            {pending === 'save' ? 'Saving…' : 'Save draft'}
          </button>
          <button
            className="rounded-full border-2 border-[var(--ink)] bg-[var(--soft-yellow)] px-6 py-3 font-bold disabled:opacity-50"
            disabled={!acknowledged || dirty || pending !== null}
            onClick={() => void submit('publish')}
            type="button"
          >
            {pending === 'publish' ? 'Publishing…' : 'Publish version'}
          </button>
          <Link className="rounded-full border-2 border-[var(--ink)] px-6 py-3 font-bold" href={`/admin/profiles/${draft.code}/preview?version=${encodeURIComponent(version)}`}>Preview draft</Link>
          <Link
            className="rounded-full px-6 py-3 font-bold underline underline-offset-4"
            href="/admin/profiles"
          >
            Cancel
          </Link>
        </div>
      </form>

      <aside>
        <ImageUpload
          action={uploadAction}
          code={draft.code}
          currentAlt={draft.image.alt.enGB}
          currentImage={imagePreviewUrl || draft.image.optimized}
          onUploaded={(paths) => {
            setDirty(true);
            setDraft((current) => ({ ...current, image: { ...current.image, ...paths } }));
          }}
          version={version}
        />
      </aside>
    </div>
  );
}
