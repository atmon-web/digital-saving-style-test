import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
  settings?: Partial<ReturnType<typeof publishedSettingsRow>>;
  questions?: ReturnType<typeof publishedQuestionRows>;
} = {}) {
  const settings = {
    ...publishedSettingsRow(options.allowAnonymousResults ?? true),
    ...options.settings,
  };
  const from = vi.fn((view: string) => ({
    select: vi.fn().mockResolvedValue(view === 'published_test_settings'
      ? { data: [settings], error: null }
      : { data: options.questions ?? publishedQuestionRows(), error: null }),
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

function streamedRequest(
  body: ReadableStream<Uint8Array>,
  headers: Record<string, string> = {},
) {
  return new Request('https://example.test/api/anonymous-results', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://example.test',
      ...headers,
    },
    body,
    duplex: 'half',
  } as RequestInit & { duplex: 'half' });
}

beforeEach(() => {
  vi.stubEnv('ANONYMOUS_RESULTS_ENABLED', 'true');
  state.client = client();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('anonymous results route', () => {
  it('fails closed before touching Supabase unless the server collection gate is enabled', async () => {
    vi.stubEnv('ANONYMOUS_RESULTS_ENABLED', 'false');

    const response = await POST(request(validPayload));

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ ok: false, retryable: false, status: 'disabled' });
    expect(state.client?.from).not.toHaveBeenCalled();
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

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

  it('rejects dimension scores that do not match server-recomputed averages', async () => {
    const response = await POST(request({
      ...validPayload,
      scores: { ...validPayload.scores, collection: 2 },
    }));

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ ok: false, retryable: false, status: 'invalid' });
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('rejects both missing required follow-ups and unexpected follow-ups', async () => {
    const ambiguousPayload: AnonymousResultSubmission = {
      ...validPayload,
      answers: Object.fromEntries(
        seedContent.questions.map((question) => [question.id, 3]),
      ) as AnonymousResultSubmission['answers'],
      followUpAnswers: {
        organization: 'A',
        retention: 'A',
        revisiting: 'A',
      },
      scores: { collection: 3, organization: 3, retention: 3, revisiting: 3 },
    };

    const missing = await POST(request(ambiguousPayload));
    const unexpected = await POST(request({
      ...validPayload,
      followUpAnswers: { collection: 'A' },
    }));

    expect(missing.status).toBe(422);
    expect(unexpected.status).toBe(422);
    expect(await missing.json()).toEqual({ ok: false, retryable: false, status: 'invalid' });
    expect(await unexpected.json()).toEqual({ ok: false, retryable: false, status: 'invalid' });
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('uses current published scoring directions rather than trusting the completed payload', async () => {
    const changedQuestions = publishedQuestionRows();
    changedQuestions[0] = { ...changedQuestions[0], scoring_direction: 'forward' };
    state.client = client({ questions: changedQuestions });

    const response = await POST(request(validPayload));

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ ok: false, retryable: false, status: 'invalid' });
    expect(state.client.rpc).not.toHaveBeenCalled();
  });

  it('uses current published thresholds rather than trusting stale follow-up classifications', async () => {
    state.client = client({ settings: { a_threshold: 2.5, b_threshold: 2.8 } });
    const stalePayload: AnonymousResultSubmission = {
      ...validPayload,
      answers: Object.fromEntries(
        seedContent.questions.map((question) => [question.id, 3]),
      ) as AnonymousResultSubmission['answers'],
      followUpAnswers: {
        collection: 'A',
        organization: 'A',
        retention: 'A',
        revisiting: 'A',
      },
      scores: { collection: 3, organization: 3, retention: 3, revisiting: 3 },
    };

    const response = await POST(request(stalePayload));

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ ok: false, retryable: false, status: 'invalid' });
    expect(state.client.rpc).not.toHaveBeenCalled();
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
    expect(await disabled.json()).toEqual({
      ok: false,
      retryable: false,
      status: 'disabled',
    });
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

  it('rejects requests without an Origin and non-JSON media types generically', async () => {
    const missingOrigin = await POST(new Request(
      'https://example.test/api/anonymous-results',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(validPayload),
      },
    ));
    const nonJson = await POST(request(validPayload, { 'content-type': 'text/plain' }));

    expect(missingOrigin.status).toBe(403);
    expect(nonJson.status).toBe(415);
    expect(await missingOrigin.json()).toEqual({ ok: false, retryable: false, status: 'invalid' });
    expect(await nonJson.json()).toEqual({ ok: false, retryable: false, status: 'invalid' });
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('cancels a chunked body immediately when streamed bytes cross 16 KiB', async () => {
    let pulls = 0;
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        if (pulls === 1) {
          controller.enqueue(new Uint8Array(16_385));
        } else {
          controller.enqueue(new TextEncoder().encode(JSON.stringify(validPayload)));
          controller.close();
        }
      },
      cancel() {
        cancelled = true;
      },
    });

    const response = await POST(streamedRequest(body));

    expect(response.status).toBe(413);
    expect(cancelled).toBe(true);
    expect(pulls).toBe(1);
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('keeps an over-limit response at 413 when the stream rejects cancellation', async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(16_385));
      },
      cancel() {
        throw new Error('cancel failed');
      },
    });

    const response = await POST(streamedRequest(body));

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ ok: false, retryable: false, status: 'invalid' });
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it('does not misclassify a just-under-limit split multibyte body as oversized', async () => {
    const encoder = new TextEncoder();
    const payloadWithUnapprovedText = { ...validPayload, note: '' };
    const emptyBytes = encoder.encode(JSON.stringify(payloadWithUnapprovedText)).byteLength;
    payloadWithUnapprovedText.note = '界'.repeat(Math.floor((16_383 - emptyBytes) / 3));
    const encoded = encoder.encode(JSON.stringify(payloadWithUnapprovedText));
    expect(encoded.byteLength).toBeLessThanOrEqual(16_383);
    expect(encoded.byteLength).toBeGreaterThan(16_370);
    let offset = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (offset >= encoded.byteLength) {
          controller.close();
          return;
        }
        const end = Math.min(encoded.byteLength, offset + 1_001);
        controller.enqueue(encoded.slice(offset, end));
        offset = end;
      },
    });

    const response = await POST(streamedRequest(body));

    expect(response.status).toBe(400);
    expect(response.status).not.toBe(413);
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });

  it.each([
    ['invalid UTF-8', () => new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([0xc3, 0x28]));
        controller.close();
      },
    })],
    ['body stream error', () => new ReadableStream<Uint8Array>({
      start(controller) {
        controller.error(new Error('stream failed'));
      },
    })],
  ])('fails safely for %s', async (_label, createBody) => {
    const response = await POST(streamedRequest(createBody()));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, retryable: false, status: 'invalid' });
    expect(state.client?.rpc).not.toHaveBeenCalled();
  });
});

describe('anonymous result browser submission', () => {
  it('preserves a server-disabled response as a terminal client state', async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json(
      { ok: false, retryable: false, status: 'disabled' },
      { status: 403 },
    ));

    const result = await submitAnonymousResult(validPayload, fetcher);

    expect(result).toEqual({ ok: false, retryable: false, status: 'disabled' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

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
