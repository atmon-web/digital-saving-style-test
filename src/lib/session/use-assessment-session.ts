'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import type { AnswerValue, Dimension, Locale, Side } from '@/src/domain/types';
import { writeLocale } from '@/src/lib/i18n';

import { createSessionStore, type SessionStore } from './store';
import type { AssessmentSession } from './types';

export interface CreateAssessmentSessionInput {
  testVersion: string;
  questionVersion: string;
  scoringVersion: string;
  contentFingerprint: string;
  questionOrder: string[];
  locale: Locale;
}

export interface AssessmentSessionAdapters {
  createId?: () => string;
  now?: () => Date;
}

const subscribeToHydration = () => () => {};
const getHydratedClientSnapshot = () => true;
const getHydratedServerSnapshot = () => false;
const getServerSessionSnapshot = () => null;

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useAssessmentSession(
  providedStore?: SessionStore,
  adapters: AssessmentSessionAdapters = {},
) {
  const [store] = useState(() => providedStore ?? createSessionStore());
  const restoredSession = useSyncExternalStore(
    subscribeToHydration,
    store.read,
    getServerSessionSnapshot,
  );
  const ready = useSyncExternalStore(
    subscribeToHydration,
    getHydratedClientSnapshot,
    getHydratedServerSnapshot,
  );
  const [localSession, setLocalSession] = useState<AssessmentSession | null | undefined>(undefined);
  const session = localSession === undefined ? restoredSession : localSession;
  const [conflict, setConflict] = useState<AssessmentSession | null>(null);
  const sessionRef = useRef(session);
  const [createId] = useState<() => string>(() => adapters.createId ?? createSessionId);
  const [now] = useState<() => Date>(() => adapters.now ?? (() => new Date()));

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => store.subscribe(setConflict), [store]);

  const persist = useCallback((next: AssessmentSession): AssessmentSession => {
    const saved = store.write(next);
    sessionRef.current = saved;
    setLocalSession(saved);
    return saved;
  }, [store]);

  const buildNewSession = useCallback((input: CreateAssessmentSessionInput): AssessmentSession => ({
    id: createId(),
    testVersion: input.testVersion,
    questionVersion: input.questionVersion,
    scoringVersion: input.scoringVersion,
    contentFingerprint: input.contentFingerprint,
    questionOrder: [...input.questionOrder],
    answers: {},
    followUpAnswers: {},
    currentIndex: 0,
    locale: input.locale,
    revision: 0,
    updatedAt: now().toISOString(),
  }), [createId, now]);

  const createNew = useCallback((input: CreateAssessmentSessionInput): AssessmentSession => {
    const next = buildNewSession(input);
    writeLocale(input.locale);
    setConflict(null);
    return persist(next);
  }, [buildNewSession, persist]);

  const replaceWithNew = useCallback((input: CreateAssessmentSessionInput): AssessmentSession => {
    const next = store.replace(buildNewSession(input));
    writeLocale(input.locale);
    setConflict(null);
    sessionRef.current = next;
    setLocalSession(next);
    return next;
  }, [buildNewSession, store]);

  const updateSession = useCallback((
    update: (current: AssessmentSession) => AssessmentSession,
  ): AssessmentSession | null => {
    const current = sessionRef.current;
    if (!current) return null;

    return persist({
      ...update(current),
      revision: current.revision + 1,
      updatedAt: now().toISOString(),
    });
  }, [now, persist]);

  const saveAnswer = useCallback((questionId: string, answer: AnswerValue) => updateSession(
    (current) => ({
      ...current,
      answers: { ...current.answers, [questionId]: answer },
    }),
  ), [updateSession]);

  const saveFollowUpAnswer = useCallback((dimension: Dimension, side: Side) => updateSession(
    (current) => ({
      ...current,
      followUpAnswers: { ...current.followUpAnswers, [dimension]: side },
    }),
  ), [updateSession]);

  const moveTo = useCallback((currentIndex: number) => updateSession(
    (current) => ({ ...current, currentIndex }),
  ), [updateSession]);

  const setLocale = useCallback((locale: Locale) => {
    writeLocale(locale);
    return updateSession((current) => ({ ...current, locale }));
  }, [updateSession]);

  const bindContentFingerprint = useCallback((contentFingerprint: string) => updateSession(
    (current) => ({ ...current, contentFingerprint }),
  ), [updateSession]);

  const reset = useCallback(() => {
    store.clear();
    sessionRef.current = null;
    setLocalSession(null);
    setConflict(null);
  }, [store]);

  const acceptConflict = useCallback(() => {
    if (!conflict) return null;
    const accepted = persist(conflict);
    setConflict((current) => (
      current
      && current.id === accepted.id
      && current.revision > accepted.revision
        ? current
        : null
    ));
    return accepted;
  }, [conflict, persist]);

  const dismissConflict = useCallback(() => setConflict(null), []);

  return {
    session,
    ready,
    persistent: store.persistent,
    conflict,
    createNew,
    replaceWithNew,
    saveAnswer,
    saveFollowUpAnswer,
    moveTo,
    setLocale,
    bindContentFingerprint,
    reset,
    acceptConflict,
    dismissConflict,
  };
}
