'use client';

import { useState } from 'react';

import {
  uploadProfileImage,
  type ProfileActionState,
} from './actions';

export type ProfileImageAction = (
  previousState: ProfileActionState | null,
  formData: FormData,
) => Promise<ProfileActionState>;

interface ImageUploadProps {
  code: string;
  version: string;
  currentImage: string;
  currentAlt: string;
  action?: ProfileImageAction;
  onUploaded(paths: { original: string; optimized: string }): void;
}

export function ImageUpload({
  code,
  version,
  currentImage,
  currentAlt,
  action = uploadProfileImage,
  onUploaded,
}: ImageUploadProps) {
  const [state, setState] = useState<ProfileActionState | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <section className="rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5" aria-labelledby="profile-image-title">
      <h2 className="text-lg font-bold" id="profile-image-title">Profile image</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt={currentAlt}
        className="mt-4 aspect-square w-full max-w-xs rounded-[var(--radius-md)] border-2 border-[var(--ink)] object-contain"
        src={currentImage}
      />
      <form
        className="mt-4 space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          setPending(true);
          try {
            const nextState = await action(null, new FormData(event.currentTarget));
            setState(nextState);
            if (nextState.status === 'success' && nextState.image) onUploaded(nextState.image);
          } catch {
            setState({ status: 'error', message: 'An unexpected error occurred. Please try the upload again.' });
          } finally {
            setPending(false);
          }
        }}
      >
        <input name="code" type="hidden" value={code} />
        <input name="version" type="hidden" value={version} />
        <label className="grid gap-2 text-sm font-semibold" htmlFor="profile-image-file">
          Replacement image
          <input
            accept="image/png,image/jpeg,image/webp"
            className="rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-2"
            id="profile-image-file"
            name="image"
            required
            type="file"
          />
        </label>
        <p className="text-xs text-[var(--ink-muted)]">PNG, JPEG or WebP · 10MB maximum · 256–8,000px per side.</p>
        <button className="rounded-full border-2 border-[var(--ink)] px-5 py-2 font-semibold disabled:opacity-50" disabled={pending} type="submit">
          {pending ? 'Uploading…' : 'Upload replacement'}
        </button>
        {state ? <p role={state.status === 'success' ? 'status' : 'alert'}>{state.message}</p> : null}
      </form>
    </section>
  );
}
