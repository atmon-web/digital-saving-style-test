'use server';

import { revalidatePath } from 'next/cache';
import {
  requireAdmin,
  type AdminAuthClient,
  type AdminIdentity,
} from '@/src/features/admin/auth/require-admin';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';
import { validateQuestionDraft } from './validation';
export type QuestionActionState = {
  status: 'idle' | 'success' | 'invalid' | 'error' | 'unavailable';
  message: string;
  fieldErrors?: Record<string, string[]>;
};

type RpcClient = {
  rpc(name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }>;
};

export interface QuestionActionDependencies {
  createClient(): Promise<RpcClient | null>;
  authorize(client: RpcClient | null, intendedRoute: string): Promise<AdminIdentity>;
  revalidate(path: string, type?: 'page' | 'layout'): void;
}

const defaultDependencies: QuestionActionDependencies = {
  createClient: async () => createServerSupabaseClient() as Promise<RpcClient | null>,
  authorize: async (client, intendedRoute) => requireAdmin({
    client: client as unknown as AdminAuthClient | null,
    intendedRoute,
  }),
  revalidate: revalidatePath,
};

function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function formJson(formData: FormData, name: string): unknown {
  try {
    return JSON.parse(formText(formData, name));
  } catch {
    return undefined;
  }
}

export async function saveQuestionDraft(
  _previous: QuestionActionState | null,
  formData: FormData,
  dependencies: QuestionActionDependencies = defaultDependencies,
): Promise<QuestionActionState> {
  const client = await dependencies.createClient();
  await dependencies.authorize(client, '/admin/questions');
  if (!client) {
    return { status: 'unavailable', message: 'Question management is not configured.' };
  }

  const parsed = validateQuestionDraft({
    questionVersion: formText(formData, 'questionVersion'),
    questions: formJson(formData, 'questions'),
    followUps: formJson(formData, 'followUps'),
  });
  if (!parsed.success) {
    return {
      status: 'invalid',
      message: parsed.error.issues[0]?.message ?? 'Review the question draft.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { questionVersion, questions, followUps } = parsed.data;
  try {
    const { error } = await client.rpc('save_assessment_question_draft', {
      p_question_version: questionVersion,
      p_questions: questions.map((question) => ({
        stable_key: question.id,
        display_order: question.order,
        text_zh_cn: question.text.zhCN,
        text_en_gb: question.text.enGB,
        dimension: question.dimension,
        scoring_direction: question.scoringDirection,
        active: question.active,
      })),
      p_follow_ups: followUps.map((followUp) => ({
        stable_key: `follow-up-${followUp.dimension}`,
        dimension: followUp.dimension,
        prompt_zh_cn: followUp.prompt.zhCN,
        prompt_en_gb: followUp.prompt.enGB,
        option_a_zh_cn: followUp.optionA.zhCN,
        option_a_en_gb: followUp.optionA.enGB,
        option_b_zh_cn: followUp.optionB.zhCN,
        option_b_en_gb: followUp.optionB.enGB,
        active: followUp.active,
      })),
    });
    if (error) {
      return { status: 'error', message: 'The question draft could not be saved.' };
    }
  } catch {
    return { status: 'error', message: 'The question draft outcome is unknown. Reload before retrying.' };
  }

  dependencies.revalidate('/admin/questions');
  return { status: 'success', message: `Question draft ${questionVersion} saved.` };
}
