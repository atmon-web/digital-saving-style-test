import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createSessionStore,
  type SessionBroadcastChannel,
} from '@/src/lib/session/store';
import type { AssessmentSession } from '@/src/lib/session/types';
import { useAssessmentSession } from '@/src/lib/session/use-assessment-session';

const SESSION_KEY = 'digital-saving-style/session/v1';
const LOCALE_COOKIE = 'digital-saving-style-locale';

class MemoryStorage implements Storage {
  readonly #values = new Map<string, string>();

  get length(): number {
    return this.#values.size;
  }

  clear(): void {
    this.#values.clear();
  }

  getItem(key: string): string | null {
    return this.#values.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.#values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.#values.delete(key);
  }

  setItem(key: string, value: string): void {
    this.#values.set(key, value);
  }
}

const currentSession: AssessmentSession = {
  id: 'session-1',
  testVersion: 'v1',
  questionOrder: ['q2', 'q1'],
  answers: { q2: 4 },
  followUpAnswers: { collection: 'A' },
  currentIndex: 1,
  locale: 'zh-CN',
  revision: 4,
  updatedAt: '2026-08-03T00:00:00.000Z',
};

afterEach(() => {
  document.cookie = `${LOCALE_COOKIE}=; Max-Age=0; Path=/`;
});

describe('assessment session lifecycle', () => {
  it('persists the exact session structure through create, answer, move and locale changes', () => {
    const storage = new MemoryStorage();
    const store = createSessionStore({ storage, broadcastChannelFactory: null });
    const { result } = renderHook(() => useAssessmentSession(store, {
      createId: () => 'session-1',
      now: () => new Date('2026-08-03T12:00:00.000Z'),
    }));

    act(() => {
      result.current.createNew({
        testVersion: 'v1',
        questionOrder: ['q2', 'q1'],
        locale: 'zh-CN',
      });
    });
    expect(JSON.parse(storage.getItem(SESSION_KEY)!)).toEqual({
      id: 'session-1',
      testVersion: 'v1',
      questionOrder: ['q2', 'q1'],
      answers: {},
      followUpAnswers: {},
      currentIndex: 0,
      locale: 'zh-CN',
      revision: 0,
      updatedAt: '2026-08-03T12:00:00.000Z',
    });

    act(() => result.current.saveAnswer('q2', 4));
    expect(JSON.parse(storage.getItem(SESSION_KEY)!)).toMatchObject({
      answers: { q2: 4 },
      revision: 1,
    });

    act(() => result.current.moveTo(1));
    expect(JSON.parse(storage.getItem(SESSION_KEY)!)).toMatchObject({
      currentIndex: 1,
      revision: 2,
    });

    act(() => result.current.setLocale('en-GB'));
    expect(JSON.parse(storage.getItem(SESSION_KEY)!)).toEqual({
      id: 'session-1',
      testVersion: 'v1',
      questionOrder: ['q2', 'q1'],
      answers: { q2: 4 },
      followUpAnswers: {},
      currentIndex: 1,
      locale: 'en-GB',
      revision: 3,
      updatedAt: '2026-08-03T12:00:00.000Z',
    });
    expect(document.cookie).toContain(`${LOCALE_COOKIE}=en-GB`);

    act(() => result.current.reset());
    expect(result.current.session).toBeNull();
    expect(storage.getItem(SESSION_KEY)).toBeNull();
  });

  it('persists follow-up answers without changing the session shape', () => {
    const storage = new MemoryStorage();
    const store = createSessionStore({ storage, broadcastChannelFactory: null });
    const { result } = renderHook(() => useAssessmentSession(store, {
      createId: () => 'session-1',
      now: () => new Date('2026-08-03T12:00:00.000Z'),
    }));

    act(() => result.current.createNew({
      testVersion: 'v1',
      questionOrder: ['q1'],
      locale: 'zh-CN',
    }));
    act(() => result.current.saveFollowUpAnswer('retention', 'B'));

    expect(JSON.parse(storage.getItem(SESSION_KEY)!)).toMatchObject({
      followUpAnswers: { retention: 'B' },
      revision: 1,
    });
  });
});

describe('resilient session storage', () => {
  it('validates stored sessions before exposing them', () => {
    const storage = new MemoryStorage();
    storage.setItem(SESSION_KEY, JSON.stringify({
      ...currentSession,
      answers: { q2: 8 },
    }));

    const store = createSessionStore({ storage, broadcastChannelFactory: null });

    expect(store.read()).toBeNull();
  });

  it('archives an incompatible session version before persisting a clean one', () => {
    const storage = new MemoryStorage();
    const oldSession = { ...currentSession, testVersion: 'v0' };
    storage.setItem(SESSION_KEY, JSON.stringify(oldSession));
    const store = createSessionStore({
      storage,
      now: () => 1_786_320_000_000,
      broadcastChannelFactory: null,
    });

    store.write({
      ...currentSession,
      answers: {},
      followUpAnswers: {},
      currentIndex: 0,
      revision: 0,
    });

    expect(JSON.parse(storage.getItem('digital-saving-style/session/archive/1786320000000')!))
      .toEqual(oldSession);
    expect(JSON.parse(storage.getItem(SESSION_KEY)!)).toMatchObject({
      testVersion: 'v1',
      answers: {},
      revision: 0,
    });
  });

  it('switches to memory mode when a persistent write fails', () => {
    const storage = new MemoryStorage();
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage unavailable', 'QuotaExceededError');
    });
    const store = createSessionStore({ storage, broadcastChannelFactory: null });

    expect(store.persistent).toBe(true);
    expect(store.write(currentSession)).toEqual(currentSession);
    expect(store.persistent).toBe(false);
    expect(store.read()).toEqual(currentSession);
  });

  it('signals higher storage-event revisions without replacing memory state', () => {
    const storage = new MemoryStorage();
    const store = createSessionStore({ storage, broadcastChannelFactory: null });
    store.write(currentSession);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    const incoming = { ...currentSession, answers: { q2: 5 as const }, revision: 5 };

    window.dispatchEvent(new StorageEvent('storage', {
      key: SESSION_KEY,
      newValue: JSON.stringify(incoming),
    }));

    expect(listener).toHaveBeenCalledWith(incoming);
    expect(store.read()).toEqual(currentSession);
    unsubscribe();
  });

  it('does not let a stale local mutation overwrite a newer persisted revision', () => {
    const storage = new MemoryStorage();
    const store = createSessionStore({ storage, broadcastChannelFactory: null });
    store.write(currentSession);
    const listener = vi.fn();
    store.subscribe(listener);
    const incoming = { ...currentSession, answers: { q2: 5 as const }, revision: 5 };
    storage.setItem(SESSION_KEY, JSON.stringify(incoming));

    const writeResult = store.write({
      ...currentSession,
      answers: { q2: 3 },
      revision: 5,
    });

    expect(listener).toHaveBeenCalledWith(incoming);
    expect(writeResult).toEqual(currentSession);
    expect(store.read()).toEqual(currentSession);
    expect(JSON.parse(storage.getItem(SESSION_KEY)!)).toEqual(incoming);
  });

  it('prefers BroadcastChannel and reports a conflict to the hook', () => {
    const storage = new MemoryStorage();
    let channelName = '';
    let channel: SessionBroadcastChannel | null = null;
    const postMessage = vi.fn();
    const store = createSessionStore({
      storage,
      broadcastChannelFactory: (name) => {
        channelName = name;
        channel = { onmessage: null, postMessage, close: vi.fn() };
        return channel;
      },
    });
    store.write(currentSession);
    const { result } = renderHook(() => useAssessmentSession(store));
    const incoming = { ...currentSession, revision: 6 };

    act(() => channel?.onmessage?.({ data: incoming } as MessageEvent));

    expect(channelName).toBe('digital-saving-style-session');
    expect(postMessage).toHaveBeenCalledWith(currentSession);
    expect(result.current.conflict).toEqual(incoming);
    expect(result.current.session).toEqual(currentSession);
  });
});
