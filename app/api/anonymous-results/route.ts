import { z } from 'zod';

import type { Question, TestSettings } from '@/src/domain/types';
import {
  anonymousResultSubmissionSchema,
  validateCanonicalAnonymousResult,
} from '@/src/features/results/submit-anonymous-result';
import { createServiceRoleSupabaseClient } from '@/src/lib/supabase/server';

export const runtime = 'nodejs';

const MAX_BODY_BYTES = 16_384;
const settingsRowSchema = z.object({
  a_threshold: z.coerce.number().min(1).max(5),
  b_threshold: z.coerce.number().min(1).max(5),
  allow_anonymous_results: z.boolean(),
  test_version: z.string().trim().min(1),
  question_version: z.string().trim().min(1),
  scoring_version: z.string().trim().min(1),
}).strict().refine((row) => row.a_threshold < row.b_threshold);
const questionRowSchema = z.object({
  stable_key: z.custom<`q${number}`>((value) => typeof value === 'string' && /^q\d+$/.test(value)),
  display_order: z.number().int().positive(),
  dimension: z.enum(['collection', 'organization', 'retention', 'revisiting']),
  scoring_direction: z.enum(['forward', 'reverse']),
  active: z.boolean(),
  question_version: z.string().trim().min(1),
}).strict();

function json(body: object, status: number): Response {
  return Response.json(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  });
}

function unavailable(): Response {
  return json({ ok: false, retryable: true, status: 'unavailable' }, 503);
}

async function readBoundedUtf8Body(request: Request): Promise<
  | { ok: true; text: string }
  | { ok: false; status: 400 | 413 }
> {
  if (!request.body) return { ok: false, status: 400 };
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let byteCount = 0;
  let text = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteCount += value.byteLength;
      if (byteCount > MAX_BODY_BYTES) {
        try {
          await reader.cancel();
        } catch {
          // The size violation remains authoritative if source cancellation fails.
        }
        return { ok: false, status: 413 };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { ok: true, text };
  } catch {
    try {
      await reader.cancel();
    } catch {
      // A failed source may already be closed and uncancellable.
    }
    return { ok: false, status: 400 };
  } finally {
    reader.releaseLock();
  }
}

function mapSettings(row: z.infer<typeof settingsRowSchema>): Pick<
  TestSettings,
  | 'anonymousCollectionEnabled'
  | 'lowerThreshold'
  | 'upperThreshold'
  | 'testVersion'
  | 'questionVersion'
  | 'scoringVersion'
> {
  return {
    anonymousCollectionEnabled: row.allow_anonymous_results,
    lowerThreshold: row.a_threshold,
    upperThreshold: row.b_threshold,
    testVersion: row.test_version,
    questionVersion: row.question_version,
    scoringVersion: row.scoring_version,
  };
}

function mapQuestion(row: z.infer<typeof questionRowSchema>): Question {
  return {
    id: row.stable_key,
    order: row.display_order,
    text: { zhCN: row.stable_key, enGB: row.stable_key },
    dimension: row.dimension,
    scoringDirection: row.scoring_direction,
    active: row.active,
    version: row.question_version,
  };
}

export async function POST(request: Request): Promise<Response> {
  if (process.env.ANONYMOUS_RESULTS_ENABLED !== 'true') {
    return json({ ok: false, retryable: false, status: 'disabled' }, 403);
  }

  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim();
  if (contentType !== 'application/json') {
    return json({ ok: false, retryable: false, status: 'invalid' }, 415);
  }

  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) {
    return json({ ok: false, retryable: false, status: 'invalid' }, 403);
  }

  const declaredLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return json({ ok: false, retryable: false, status: 'invalid' }, 413);
  }

  const body = await readBoundedUtf8Body(request);
  if (!body.ok) return json({ ok: false, retryable: false, status: 'invalid' }, body.status);

  let decoded: unknown;
  try {
    decoded = JSON.parse(body.text);
  } catch {
    return json({ ok: false, retryable: false, status: 'invalid' }, 400);
  }
  const parsed = anonymousResultSubmissionSchema.safeParse(decoded);
  if (!parsed.success) {
    return json({ ok: false, retryable: false, status: 'invalid' }, 400);
  }

  const client = createServiceRoleSupabaseClient();
  if (!client) return unavailable();

  try {
    const [settingsResponse, questionsResponse] = await Promise.all([
      client.from('published_test_settings').select(
        'a_threshold,b_threshold,allow_anonymous_results,test_version,question_version,scoring_version',
      ),
      client.from('published_questions').select(
        'stable_key,display_order,dimension,scoring_direction,active,question_version',
      ),
    ]);
    if (settingsResponse.error || questionsResponse.error) return unavailable();

    const settingsRows = z.array(settingsRowSchema).length(1).safeParse(settingsResponse.data);
    const questionRows = z.array(questionRowSchema).length(24).safeParse(questionsResponse.data);
    if (!settingsRows.success || !questionRows.success) return unavailable();

    const validation = validateCanonicalAnonymousResult(
      parsed.data,
      questionRows.data.map(mapQuestion),
      mapSettings(settingsRows.data[0]),
    );
    if (!validation.ok) {
      if (validation.reason === 'disabled') {
        return json({ ok: false, retryable: false, status: 'disabled' }, 403);
      }
      const status = validation.reason === 'version' ? 409 : 422;
      return json({ ok: false, retryable: false, status: 'invalid' }, status);
    }

    const { error } = await client.rpc('submit_anonymous_result', {
      p_consent: true,
      p_anonymous_session_id: parsed.data.anonymousSessionId,
      p_test_version: parsed.data.testVersion,
      p_question_version: parsed.data.questionVersion,
      p_scoring_version: parsed.data.scoringVersion,
      p_language: parsed.data.language,
      p_answers: parsed.data.answers,
      p_follow_up_answers: parsed.data.followUpAnswers,
      p_scores: parsed.data.scores,
      p_result_code: validation.result.code,
    });
    if (error?.code === '23505') {
      return json({ ok: true, status: 'already-submitted' }, 200);
    }
    if (error) return unavailable();
    return json({ ok: true, status: 'submitted' }, 201);
  } catch {
    return unavailable();
  }
}
