import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  publishProfile,
  saveProfileDraft,
  uploadProfileImage,
  type ProfileActionDependencies,
} from '@/src/features/admin/profiles/actions';
import { MAX_PROFILE_IMAGE_BYTES } from '@/src/features/admin/profiles/profile-schema';

function validProfileForm(): FormData {
  const form = new FormData();
  form.set('code', 'AAAA');
  form.set('version', 'v2');
  form.set('sortOrder', '1');
  for (const [name, value] of Object.entries({
    nameZhCN: '中文名称', nameEnGB: 'English name',
    taglineZhCN: '中文标语', taglineEnGB: 'English tagline',
    descriptionZhCN: '中文描述', descriptionEnGB: 'English description',
    adviceZhCN: '中文建议', adviceEnGB: 'English advice',
    imageAltZhCN: '中文替代文本', imageAltEnGB: 'English image alt',
    originalImagePath: '/images/profiles/original/1.png',
    optimizedImagePath: '/images/profiles/optimized/1.webp',
  })) form.set(name, value);
  form.append('strengthsZhCN', '中文优势');
  form.append('strengthsEnGB', 'English strength');
  form.append('challengesZhCN', '中文挑战');
  form.append('challengesEnGB', 'English challenge');
  return form;
}

function actionDependencies(overrides: Partial<ProfileActionDependencies> = {}) {
  const upload = vi.fn().mockResolvedValue({ error: null });
  const remove = vi.fn().mockResolvedValue({ error: null });
  const rpc = vi.fn().mockResolvedValue({ data: 'draft-id', error: null });
  const client = {
    rpc,
    storage: { from: vi.fn(() => ({ upload, remove })) },
  };
  const dependencies: ProfileActionDependencies = {
    createClient: vi.fn().mockResolvedValue(client),
    authorize: vi.fn().mockResolvedValue({ userId: 'admin-1', email: 'admin@example.test' }),
    processImage: vi.fn().mockResolvedValue({
      format: 'png', width: 600, height: 600, optimized: new Uint8Array([8, 9]),
    }),
    now: () => new Date('2026-08-03T06:00:00.000Z'),
    randomId: () => 'unique-id',
    revalidate: vi.fn(),
    ...overrides,
  };
  return { dependencies, client, rpc, upload, remove };
}

function uploadForm(file: File): FormData {
  const form = new FormData();
  form.set('code', 'AAAA');
  form.set('version', 'v2');
  form.set('image', file);
  return form;
}

describe('profile draft actions', () => {
  it('re-authorizes and validates before writing a draft', async () => {
    const { dependencies, rpc } = actionDependencies();
    const form = validProfileForm();
    form.set('code', '../AAAA');

    await expect(saveProfileDraft(null, form, dependencies)).resolves.toMatchObject({
      status: 'invalid',
    });
    expect(dependencies.authorize).toHaveBeenCalledOnce();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('saves a validated bilingual profile into a complete draft version transaction', async () => {
    const { dependencies, rpc } = actionDependencies();

    await expect(saveProfileDraft(null, validProfileForm(), dependencies)).resolves.toEqual({
      status: 'success',
      message: 'Draft v2 saved.',
    });
    expect(dependencies.authorize).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith('save_saving_profile_draft', expect.objectContaining({
      p_code: 'AAAA',
      p_content_version: 'v2',
      p_name_en_gb: 'English name',
      p_strengths_zh_cn: ['中文优势'],
    }));
  });

  it('rejects excessive bilingual copy and array counts before the draft RPC', async () => {
    const { dependencies, rpc } = actionDependencies();
    const form = validProfileForm();
    form.set('descriptionEnGB', 'x'.repeat(4_001));
    for (let index = 0; index < 9; index += 1) form.append('strengthsEnGB', `extra-${index}`);

    await expect(saveProfileDraft(null, form, dependencies)).resolves.toMatchObject({
      status: 'invalid',
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('publishes only through the complete-version transaction and attributes the current admin', async () => {
    const { dependencies, rpc } = actionDependencies();
    const form = new FormData();
    form.set('code', 'AAAA');
    form.set('version', 'v2');
    form.set('acknowledgeCompleteVersion', 'true');

    await expect(publishProfile(null, form, dependencies)).resolves.toEqual({
      status: 'success',
      message: 'All 16 profiles in v2 are now public.',
    });
    expect(dependencies.authorize).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith('publish_saving_profile_version', {
      p_content_version: 'v2',
    });
    expect(dependencies.revalidate).toHaveBeenCalledWith('/result/[resultCode]', 'page');
  });
});

describe('profile image uploads', () => {
  it.each([
    ['GIF files', new File([new Uint8Array([1])], 'avatar.gif', { type: 'image/gif' })],
    ['files over 10MB', new File([new Uint8Array(MAX_PROFILE_IMAGE_BYTES + 1)], 'avatar.png', { type: 'image/png' })],
  ])('rejects %s before image processing or storage writes', async (_label, file) => {
    const { dependencies, upload } = actionDependencies();

    await expect(uploadProfileImage(null, uploadForm(file), dependencies)).resolves.toMatchObject({
      status: 'invalid',
    });
    expect(dependencies.authorize).toHaveBeenCalledOnce();
    expect(dependencies.processImage).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it('rejects invalid image dimensions before any storage write', async () => {
    const { dependencies, upload } = actionDependencies({
      processImage: vi.fn().mockResolvedValue({
        format: 'png', width: 64, height: 64, optimized: new Uint8Array([8, 9]),
      }),
    });
    const file = new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });

    await expect(uploadProfileImage(null, uploadForm(file), dependencies)).resolves.toMatchObject({
      status: 'invalid',
      message: expect.stringMatching(/dimensions/i),
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it('rejects a decoded MIME mismatch before any storage write', async () => {
    const { dependencies, upload } = actionDependencies({
      processImage: vi.fn().mockRejectedValue(new Error('declared PNG decoded as JPEG')),
    });
    const file = new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });

    await expect(uploadProfileImage(null, uploadForm(file), dependencies)).resolves.toMatchObject({
      status: 'invalid',
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it('uses non-overwriting original and optimized paths and binds both to the draft', async () => {
    const { dependencies, rpc, upload } = actionDependencies();
    const file = new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });

    await expect(uploadProfileImage(null, uploadForm(file), dependencies)).resolves.toEqual({
      status: 'success',
      message: 'Image uploaded.',
      image: {
        original: 'original/AAAA/20260803T060000000Z-unique-id.png',
        optimized: 'optimized/AAAA/20260803T060000000Z-unique-id.webp',
      },
    });
    expect(upload).toHaveBeenNthCalledWith(1,
      'original/AAAA/20260803T060000000Z-unique-id.png',
      expect.any(Uint8Array),
      { contentType: 'image/png', upsert: false },
    );
    expect(upload).toHaveBeenNthCalledWith(2,
      'optimized/AAAA/20260803T060000000Z-unique-id.webp',
      new Uint8Array([8, 9]),
      { contentType: 'image/webp', upsert: false },
    );
    expect(rpc).toHaveBeenCalledWith('set_saving_profile_draft_images', {
      p_code: 'AAAA',
      p_content_version: 'v2',
      p_original_image_path: 'original/AAAA/20260803T060000000Z-unique-id.png',
      p_optimized_image_path: 'optimized/AAAA/20260803T060000000Z-unique-id.webp',
    });
  });

  it('removes newly written objects when a later upload step fails', async () => {
    const { dependencies, upload, remove } = actionDependencies();
    upload.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { message: 'failed' } });
    const file = new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });

    await expect(uploadProfileImage(null, uploadForm(file), dependencies)).resolves.toMatchObject({
      status: 'error',
    });
    expect(remove).toHaveBeenCalledWith([
      'original/AAAA/20260803T060000000Z-unique-id.png',
    ]);
  });

  it('cleans the original when the optimized upload throws', async () => {
    const { dependencies, upload, remove } = actionDependencies();
    upload.mockResolvedValueOnce({ error: null }).mockRejectedValueOnce(new Error('network lost'));
    const file = new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });

    await expect(uploadProfileImage(null, uploadForm(file), dependencies)).resolves.toMatchObject({
      status: 'error',
    });
    expect(remove).toHaveBeenCalledWith(['original/AAAA/20260803T060000000Z-unique-id.png']);
  });

  it.each(['returned', 'thrown'])('cleans both new objects when the draft RPC is %s failure', async (mode) => {
    const { dependencies, rpc, remove } = actionDependencies();
    if (mode === 'returned') rpc.mockResolvedValue({ data: null, error: { message: 'rejected' } });
    else rpc.mockRejectedValue(new Error('network lost'));
    const file = new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });

    await expect(uploadProfileImage(null, uploadForm(file), dependencies)).resolves.toMatchObject({
      status: 'error',
    });
    expect(remove).toHaveBeenCalledWith([
      'original/AAAA/20260803T060000000Z-unique-id.png',
      'optimized/AAAA/20260803T060000000Z-unique-id.webp',
    ]);
  });

  it('reports cleanup failure and never includes a prior asset in the removal set', async () => {
    const { dependencies, upload, remove } = actionDependencies();
    upload.mockResolvedValueOnce({ error: null }).mockRejectedValueOnce(new Error('network lost'));
    remove.mockRejectedValue(new Error('cleanup unavailable'));
    const file = new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });

    await expect(uploadProfileImage(null, uploadForm(file), dependencies)).resolves.toMatchObject({
      status: 'error',
      message: expect.stringMatching(/manual cleanup/i),
    });
    expect(remove).toHaveBeenCalledWith(['original/AAAA/20260803T060000000Z-unique-id.png']);
    expect(remove).not.toHaveBeenCalledWith(expect.arrayContaining(['/images/profiles/original/1.png']));
  });
});
