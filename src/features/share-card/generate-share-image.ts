import { toBlob as renderToBlob } from 'html-to-image';

import type { Locale } from '@/src/domain/types';
import { resultCodeSchema, type ResultCode } from '@/src/domain/types';

export type ShareImageRenderer = (
  element: HTMLElement,
  options: { width: number; height: number; pixelRatio: number },
) => Promise<Blob | null>;

export interface FileShareNavigator {
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
}

export interface ShareImageAdapters {
  toBlob?: ShareImageRenderer;
  navigator?: FileShareNavigator | null;
  downloadFile?: (file: File) => void | Promise<void>;
  delivery?: ShareImageDelivery;
}

export type ShareImageDelivery = 'auto' | 'download';

export type ShareImageResult = {
  ok: true;
  method: 'share' | 'download';
  file: File;
} | {
  ok: false;
  retryable: true;
  failure: 'generation' | 'share' | 'download';
  errorMessage: string;
  file?: File;
};

function browserNavigator(): FileShareNavigator | null {
  return typeof navigator === 'undefined' ? null : navigator;
}

function downloadInBrowser(file: File): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.name;
  anchor.hidden = true;
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    URL.revokeObjectURL(url);
  }
}

function generationError(locale: Locale): string {
  return locale === 'zh-CN'
    ? '结果图生成失败。请重试。'
    : 'The result image could not be created. Please try again.';
}

function shareError(locale: Locale): string {
  return locale === 'zh-CN'
    ? '分享没有完成。你可以重试，或在此设备上下载图片。'
    : 'Sharing did not finish. Please try again, or download the image on this device.';
}

function downloadError(locale: Locale): string {
  return locale === 'zh-CN'
    ? '图片无法下载，请重试。'
    : 'The image could not be downloaded. Please try again.';
}

export async function generateShareImage(
  element: HTMLElement,
  locale: Locale,
  adapters: ShareImageAdapters = {},
): Promise<ShareImageResult> {
  const code = resultCodeSchema.safeParse(element.dataset.resultCode);
  if (!code.success) {
    return {
      ok: false,
      retryable: true,
      failure: 'generation',
      errorMessage: generationError(locale),
    };
  }

  const toBlob = adapters.toBlob ?? renderToBlob;
  let blob: Blob | null;
  try {
    blob = await toBlob(element, { width: 1080, height: 1350, pixelRatio: 1 });
  } catch {
    return {
      ok: false,
      retryable: true,
      failure: 'generation',
      errorMessage: generationError(locale),
    };
  }
  if (!blob) {
    return {
      ok: false,
      retryable: true,
      failure: 'generation',
      errorMessage: generationError(locale),
    };
  }

  const file = new File(
    [blob],
    `digital-saving-style-${code.data satisfies ResultCode}-${locale}.png`,
    { type: 'image/png' },
  );
  const shareNavigator = adapters.navigator === undefined
    ? browserNavigator()
    : adapters.navigator;
  const shareData: ShareData = { files: [file] };
  let supportsFileSharing = false;
  if (adapters.delivery !== 'download' && shareNavigator?.share && shareNavigator.canShare) {
    try {
      supportsFileSharing = shareNavigator.canShare(shareData);
    } catch {
      supportsFileSharing = false;
    }
  }

  if (supportsFileSharing) {
    try {
      await shareNavigator!.share!(shareData);
      return { ok: true, method: 'share', file };
    } catch {
      return {
        ok: false,
        retryable: true,
        failure: 'share',
        errorMessage: shareError(locale),
        file,
      };
    }
  }

  try {
    await (adapters.downloadFile ?? downloadInBrowser)(file);
    return { ok: true, method: 'download', file };
  } catch {
    return {
      ok: false,
      retryable: true,
      failure: 'download',
      errorMessage: downloadError(locale),
      file,
    };
  }
}
