import { z } from 'zod';

import { AdminShell } from '@/src/features/admin/admin-shell';
import { logoutAction } from '@/src/features/admin/auth/actions';
import {
  AdminAccessDeniedError,
  requireAdmin,
  type AdminAuthClient,
  type AdminIdentity,
} from '@/src/features/admin/auth/require-admin';
import { QuestionTable } from '@/src/features/admin/questions/question-table';
import { validateQuestionDraft } from '@/src/features/admin/questions/validation';
import { followUpQuestionSchema, questionSchema } from '@/src/domain/types';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

const DIMENSION_ORDER = ['collection', 'organization', 'retention', 'revisiting'];

function newestTimestamp(rows: Record<string, unknown>[]): number {
  return Math.max(...rows.map((row) => Date.parse(String(row.updated_at ?? '')) || 0), 0);
}

async function identity(client: AdminAuthClient | null): Promise<AdminIdentity | null> {
  try {
    return await requireAdmin({ client, intendedRoute: '/admin/questions' });
  } catch (error) {
    if (!(error instanceof AdminAccessDeniedError)) throw error;
    return null;
  }
}

export default async function AdminQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const [{ version }, client] = await Promise.all([searchParams, createServerSupabaseClient()]);
  const admin = await identity(client as unknown as AdminAuthClient | null);
  if (!admin) return <main><p role="alert">Access denied.</p></main>;
  if (!client) return <main><p role="alert">Question management is unavailable.</p></main>;

  const [questionResult, followUpResult, settingsResult] = await Promise.all([
    client.from('questions').select('*'),
    client.from('follow_up_questions').select('*'),
    client.from('published_test_settings').select('question_version'),
  ]);
  if (questionResult.error || followUpResult.error || settingsResult.error) {
    return <AdminShell identity={admin} signOutAction={logoutAction}><p role="alert">Question content could not be loaded.</p></AdminShell>;
  }
  const requested = typeof version === 'string' ? version : undefined;
  const publishedVersion = String(settingsResult.data?.[0]?.question_version ?? '');
  const availableRows = (questionResult.data ?? []) as Record<string, unknown>[];
  const availableFollowUps = (followUpResult.data ?? []) as Record<string, unknown>[];
  const candidateVersions = [...new Set(availableRows.map((row) => String(row.question_version)))];
  const coherentVersions = candidateVersions.filter((candidate) => {
    const status = candidate === publishedVersion ? 'published' : 'draft';
    const candidateQuestions = availableRows.filter(
      (row) => row.question_version === candidate && row.status === status,
    );
    const candidateFollowUps = availableFollowUps.filter(
      (row) => row.question_version === candidate && row.status === status,
    );
    return validateQuestionDraft({
      questionVersion: candidate,
      questions: candidateQuestions.map((row) => ({
        id: row.stable_key, order: Number(row.display_order),
        text: { zhCN: row.text_zh_cn, enGB: row.text_en_gb },
        dimension: row.dimension, scoringDirection: row.scoring_direction,
        active: row.active, version: row.question_version,
      })),
      followUps: candidateFollowUps.map((row) => ({
        dimension: row.dimension,
        prompt: { zhCN: row.prompt_zh_cn, enGB: row.prompt_en_gb },
        optionA: { zhCN: row.option_a_zh_cn, enGB: row.option_a_en_gb },
        optionB: { zhCN: row.option_b_zh_cn, enGB: row.option_b_en_gb },
        active: row.active, version: row.question_version,
      })),
    }).success;
  }).sort((left, right) => {
    const leftRows = availableRows.filter((row) => row.question_version === left);
    const rightRows = availableRows.filter((row) => row.question_version === right);
    return newestTimestamp(rightRows) - newestTimestamp(leftRows) || left.localeCompare(right);
  });
  const draftVersions = coherentVersions.filter((candidate) => candidate !== publishedVersion);
  const selectedVersion = requested && coherentVersions.includes(requested)
    ? requested
    : draftVersions[0] ?? publishedVersion;
  const selectedStatus = selectedVersion === publishedVersion ? 'published' : 'draft';
  const questionRows = availableRows
    .filter((row) => row.question_version === selectedVersion && row.status === selectedStatus)
    .sort((left, right) => Number(left.display_order) - Number(right.display_order));
  const followUpRows = availableFollowUps
    .filter((row) => row.question_version === selectedVersion && row.status === selectedStatus)
    .sort((left, right) => DIMENSION_ORDER.indexOf(String(left.dimension)) - DIMENSION_ORDER.indexOf(String(right.dimension)));
  const questions = z.array(questionSchema).safeParse(questionRows.map((row) => ({
    id: row.stable_key,
    order: row.display_order,
    text: { zhCN: row.text_zh_cn, enGB: row.text_en_gb },
    dimension: row.dimension,
    scoringDirection: row.scoring_direction,
    active: row.active,
    version: row.question_version,
  })));
  const followUps = z.array(followUpQuestionSchema).safeParse(followUpRows.map((row) => ({
    dimension: row.dimension,
    prompt: { zhCN: row.prompt_zh_cn, enGB: row.prompt_en_gb },
    optionA: { zhCN: row.option_a_zh_cn, enGB: row.option_a_en_gb },
    optionB: { zhCN: row.option_b_zh_cn, enGB: row.option_b_en_gb },
    active: row.active,
    version: row.question_version,
  })));
  if (!questions.success || !followUps.success || questions.data.length !== 24 || followUps.data.length !== 4) {
    return <AdminShell identity={admin} signOutAction={logoutAction}><p role="alert">The selected question version is incomplete.</p></AdminShell>;
  }
  return (
    <AdminShell identity={admin} signOutAction={logoutAction}>
      <nav aria-label="Question versions" className="mb-4 flex flex-wrap gap-3">
        {coherentVersions.map((candidate) => (
          <a aria-current={candidate === selectedVersion ? 'page' : undefined} href={`?version=${encodeURIComponent(candidate)}`} key={candidate}>
            {candidate}{candidate === publishedVersion ? ' (published)' : ''}
          </a>
        ))}
      </nav>
      <QuestionTable draftVersion={selectedVersion} followUps={followUps.data} questions={questions.data} />
    </AdminShell>
  );
}
