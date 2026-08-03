import { beforeEach, describe, expect, it, vi } from 'vitest';

import { seedContent } from '@/src/content/seed';
import {
  submitAnonymousResult,
  type AnonymousResultSubmission,
} from '@/src/features/results/submit-anonymous-result';

const state = vi.hoisted(() => ({
  client: null as null | {
    from: ReturnType<typeof vi.fn>;
    rpc: ReturnType<typeof vi.fn>;
  },
}));

vi.mock('@/src/lib/supabase/server', () => ({
  createServiceRoleSupabaseClient: () => state.client,
}));

import { POST } from '@/app/api/anonymous-results/route';

const answers = Object.fromEntries(seedContent.questions.map((question) => [
  question.id,
  question.scoringDirection === 'forward' ? 1 : 5,
] as const)) as AnonymousResultSubmission['answers'];

const validPayload: AnonymousResultSubmission = {
  consent: true,
  anonymousSessionId: '00000000-0000-4000-8000-000000000014',
  testVersion: 'v1',
  questionVersion: 'v1',
  scoringVersion: 'v1',
  language: 'en-GB',
  answers,
  followUpAnswers: {},
  scores: { collection: 1, organization: 1, retention: 1, revisiting: 1 },
  resultCode: 'AAAA',
};

function publishedSettingsRow(allowAnonymousResults = true) {
  return {
    a_threshold: seedContent.settings.lowerThreshold,
    b_threshold: seedContent.settings.upperThreshold,
    allow_anonymous_results: allowAnonymousResults,
    test_version: 'v1',
    question_version: 'v1',
    scoring_version: 'v1',
  };
}

function publishedQuestionRows() {
  return seedContent.questions.map((question) => ({
    stable_key: question.id,
    display_order: question.order,
    dimension: question.dimension,
    scoring_direction: question.scoringDirection,
    active: question.active,
    question_version: question.version,
  }));
}

function client(options: {
  allowAnonymousResults?: boolean;
  rpcError?: { code?: string; message?: string } | null;
} = {}) {
  const from = vi.fn((view: string) => ({
    select: vi.fn().mockResolvedValue(view === 'published_test_settings'
      ? { data: [publishedSettingsRow(options.allowAnonymousResults ?? true)], error: null }
      : { data: publishedQuestionRows(), error: null }),
  }));
  const rpc = vi.fn().mockResolvedValue({
    data: options.rpcError ? null : 'stored-result-id',
    error: options.rpcError ?? null,
  });
  return { from, rpc };
}

function request(payload: unknown, headers: Record<string, string> = {}) {
  return new Request('https://example.test/api/anonymous-results', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://example.test',
      ...headers,
    },
    body: JSON.stringify(payload),
  });
}

beforeEach(() => {
  state.client = client();
});

describe('anonymous results route', () => {
  it('rejects missing explicit consent before touching the database', async () => {
    const withoutConsent: Partial<AnonymousResultSubmission> = { ...validPayload };
    delete withoutConsent.consent;

    const response = await POST(request(withoutConsent));

    expect(response.status).toBe(400);
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('rejects a version that is not the canonical current publication', async () => {
    const response = await POST(request({ ...validPayload, testVersion: 'unknown' }));

    expect(response.status).toBe(409);
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('rejects invalid result codes and extra identifying fields', async () => {
    const invalidCode = await POST(request({ ...validPayload, resultCode: 'ABCD' }));
    const identifyingField = await POST(request({
      ...validPayload,
      email: 'person@example.test',
    }));

    expect(invalidCode.status).toBe(400);
    expect(identifyingField.status).toBe(400);
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('recomputes the canonical result and rejects a client result mismatch', async () => {
    const response = await POST(request({ ...validPayload, resultCode: 'BBBB' }));

    expect(response.status).toBe(422);
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('rejects unknown answer keys instead of persisting arbitrary client data', async () => {
    const response = await POST(request({
      ...validPayload,
      answers: { ...validPayload.answers, email: 1 },
    }));

    expect(response.status).toBe(400);
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('uses the server-controlled RPC with only canonical approved columns', async () => {
    const response = await POST(request(validPayload));

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, status: 'submitted' });
    expect(state.client?.rpc).toHaveBeenCalledWith('submit_anonymous_result', {
      p_consent: true,
      p_anonymous_session_id: '00000000-0000-4000-8000-000000000014',
      p_test_version: 'v1',
      p_question_version: 'v1',
      p_scoring_version: 'v1',
      p_language: 'en-GB',
      p_answers: validPayload.answers,
      p_follow_up_answers: {},
      p_scores: validPayload.scores,
      p_result_code: 'AAAA',
    });
  });

  it('fails closed when collection is disabled or server configuration is missing', async () => {
    state.client = client({ allowAnonymousResults: false });
    const disabled = await POST(request(validPayload));
    state.client = null;
    const unavailable = await POST(request(validPayload));

    expect(disabled.status).toBe(403);
    expect(unavailable.status).toBe(503);
    expect(await unavailable.json()).toEqual({
      ok: false,
      retryable: true,
      status: 'unavailable',
    });
  });

  it('treats the RPC uniqueness guard as an idempotent success', async () => {
    state.client = client({ rpcError: { code: '23505', message: 'duplicate key' } });

    const response = await POST(request(validPayload));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, status: 'already-submitted' });
  });

  it('rejects cross-origin and oversized submissions as abuse safeguards', async () => {
    const crossOrigin = await POST(request(validPayload, { origin: 'https://attacker.test' }));
    const oversized = await POST(request(validPayload, { 'content-length': '20000' }));

    expect(crossOrigin.status).toBe(403);
    expect(oversized.status).toBe(413);
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });
});

describe('anonymous result browser submission', () => {
  it('makes one same-origin request and never retries a network failure', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('offline'));

    const result = await submitAnonymousResult(validPayload, fetcher);

    expect(result).toEqual({ ok: false, retryable: true, status: 'unavailable' });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('/api/anonymous-results', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(validPayload),
    });
  });
});
