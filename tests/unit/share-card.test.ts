import { afterEach, describe, expect, it, vi } from 'vitest';

import { generateShareImage } from '@/src/features/share-card/generate-share-image';

function shareElement(code = 'ABAB'): HTMLElement {
  const element = document.createElement('section');
  element.dataset.resultCode = code;
  return element;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('share-card image generation', () => {
  it('renders a 1080 by 1350 PNG and shares the named file when file sharing is supported', async () => {
    const blob = new Blob(['local image'], { type: 'image/png' });
    const toBlob = vi.fn().mockResolvedValue(blob);
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    const downloadFile = vi.fn();
    const element = shareElement();

    const result = await generateShareImage(element, 'zh-CN', {
      toBlob,
      navigator: { canShare, share },
      downloadFile,
    });

    expect(toBlob).toHaveBeenCalledWith(element, {
      width: 1080,
      height: 1350,
      pixelRatio: 1,
    });
    expect(result.ok).toBe(true);
    expect(result.file?.name).toBe('digital-saving-style-ABAB-zh-CN.png');
    expect(result.file?.type).toBe('image/png');
    expect(canShare).toHaveBeenCalledWith({ files: [result.file] });
    expect(share).toHaveBeenCalledWith({ files: [result.file] });
    expect(downloadFile).not.toHaveBeenCalled();
  });

  it('downloads locally without calling share when file sharing is unsupported', async () => {
    const toBlob = vi.fn().mockResolvedValue(new Blob(['local image'], { type: 'image/png' }));
    const share = vi.fn();
    const canShare = vi.fn().mockReturnValue(false);
    const downloadFile = vi.fn();

    const result = await generateShareImage(shareElement('BBAB'), 'en-GB', {
      toBlob,
      navigator: { canShare, share },
      downloadFile,
    });

    expect(result).toMatchObject({ ok: true, method: 'download' });
    expect(result.file?.name).toBe('digital-saving-style-BBAB-en-GB.png');
    expect(share).not.toHaveBeenCalled();
    expect(downloadFile).toHaveBeenCalledWith(result.file);
  });

  it('returns a visible retryable error when native sharing is rejected', async () => {
    const toBlob = vi.fn().mockResolvedValue(new Blob(['local image'], { type: 'image/png' }));
    const share = vi.fn().mockRejectedValue(new Error('cancelled'));
    const downloadFile = vi.fn();

    const result = await generateShareImage(shareElement(), 'zh-CN', {
      toBlob,
      navigator: { canShare: () => true, share },
      downloadFile,
    });

    expect(result).toMatchObject({
      ok: false,
      retryable: true,
      failure: 'share',
      errorMessage: '分享没有完成。你可以重试，或在此设备上下载图片。',
    });
    expect(result.file?.name).toBe('digital-saving-style-ABAB-zh-CN.png');
    expect(downloadFile).not.toHaveBeenCalled();

    const downloadResult = await generateShareImage(shareElement(), 'zh-CN', {
      toBlob,
      navigator: { canShare: () => true, share },
      downloadFile,
      delivery: 'download',
    });

    expect(downloadResult).toMatchObject({ ok: true, method: 'download' });
    expect(downloadFile).toHaveBeenCalledWith(downloadResult.file);
    expect(share).toHaveBeenCalledTimes(1);
  });

  it('returns a retryable error when local download is rejected', async () => {
    const result = await generateShareImage(shareElement(), 'en-GB', {
      toBlob: vi.fn().mockResolvedValue(new Blob(['local image'], { type: 'image/png' })),
      navigator: { canShare: () => false, share: vi.fn() },
      downloadFile: vi.fn(() => {
        throw new Error('download blocked');
      }),
    });

    expect(result).toMatchObject({
      ok: false,
      retryable: true,
      errorMessage: 'The image could not be downloaded. Please try again.',
    });
  });
});
