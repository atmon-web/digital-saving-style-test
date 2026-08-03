import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  readLocale,
  resolveText,
  writeLocale,
} from '@/src/lib/i18n';
import { resolveRequestLocale } from '@/src/lib/i18n/request-locale';

const LOCALE_COOKIE = 'digital-saving-style-locale';

describe('localised text resolution', () => {
  it('returns the requested English translation', () => {
    expect(resolveText({ zhCN: '中文', enGB: 'English' }, 'en-GB')).toBe('English');
  });

  it('falls back to Chinese and reports a missing English translation', () => {
    const warn = vi.fn();

    expect(resolveText({ zhCN: '中文', enGB: '' }, 'en-GB', warn)).toBe('中文');
    expect(warn).toHaveBeenCalledWith('Missing en-GB translation');
  });

  it('falls back to English and reports a missing Chinese translation', () => {
    const warn = vi.fn();

    expect(resolveText({ zhCN: '  ', enGB: 'English' }, 'zh-CN', warn)).toBe('English');
    expect(warn).toHaveBeenCalledWith('Missing zh-CN translation');
  });
});

describe('locale cookie', () => {
  it('uses the published default locale only when the request cookie is absent or invalid', () => {
    expect(resolveRequestLocale(undefined, 'en-GB')).toBe('en-GB');
    expect(resolveRequestLocale('invalid', 'en-GB')).toBe('en-GB');
    expect(resolveRequestLocale('zh-CN', 'en-GB')).toBe('zh-CN');
  });
  beforeEach(() => {
    document.cookie = `${LOCALE_COOKIE}=; Max-Age=0; Path=/`;
  });

  it('uses Chinese when the locale cookie is absent or invalid', () => {
    expect(readLocale()).toBe('zh-CN');

    document.cookie = `${LOCALE_COOKIE}=fr-FR; Path=/`;
    expect(readLocale()).toBe('zh-CN');
  });

  it('persists and reads the selected public locale', () => {
    writeLocale('en-GB');

    expect(document.cookie).toContain(`${LOCALE_COOKIE}=en-GB`);
    expect(readLocale()).toBe('en-GB');
  });
});
